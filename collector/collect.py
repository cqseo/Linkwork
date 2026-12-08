"""Bounded, resumable Common Crawl URL-index candidate mining.
No live website requests, no posting, no AI, no D1 writes. Archive hits are unverified.
Run with python collector/collect.py --crawl CC-MAIN-2026-47 --shards 1 --out work
or pass --local-parquet files to process locally acquired shards.
"""
import argparse, collections, gzip, json, pathlib, re, sqlite3, tempfile, unicodedata
from urllib.parse import urlsplit, unquote, urlunsplit
from urllib.request import Request, urlopen
from datetime import datetime, timezone

BASE = "https://data.commoncrawl.org/"
RULES = json.loads(pathlib.Path(__file__).with_name("rules.json").read_text(encoding="utf-8"))
def normalize(s):
    return re.sub(r"[\s_./-]+", "-", unicodedata.normalize("NFKC", unquote(s)).casefold()).strip("-")
# Match exact phrase within path segments, not arbitrary hostname, query or page text.
PATTERNS = {}
for lang, categories in RULES.items():
    for category, terms in categories.items():
        for term in terms:
            PATTERNS.setdefault(normalize(term), []).append((lang, category))
RE = re.compile(r"(?<![\w])(?:"+"|".join(re.escape(x) for x in sorted(PATTERNS,key=len,reverse=True))+r")(?![\w])")
def candidate(url):
    try:
        u = urlsplit(url)
        if u.scheme not in ("https","http") or not u.hostname or u.username or u.password or u.port or u.query or u.fragment:
            return None
        if len(u.path)>240 or len(u.path.split("/"))>8 or re.search(r"[\x00-\x1f\x7f]",unquote(u.path)):
            return None
        if re.search(r"(?:/|^)(?:admin|login|logout|account|user|users|private|reset|token|checkout|cart)(?:/|$)",u.path,re.I):
            return None
        if re.search(r"\.(?:jpg|png|jpeg|gif|pdf|zip|xml|js|css|svg)$",u.path,re.I):
            return None
        match=RE.search(normalize(u.path))
        if not match: return None
        host=u.hostname.encode("idna").decode().lower()
        if "." not in host or re.fullmatch(r"[\d.]+",host): return None
        canonical=urlunsplit((u.scheme,host,u.path.rstrip("/") or "/","",""))
        return canonical,host,match.group(),PATTERNS[match.group()]
    except (ValueError,UnicodeError): return None

def download(path,dest,cap):
    if not path.startswith(("crawl-data/CC-MAIN-","cc-index/table/cc-main/")) or ".." in path.split("/"):
        raise ValueError("invalid archive path")
    with urlopen(Request(BASE+path,headers={"User-Agent":"LinkworkArchiveResearch/0.1"}),timeout=60) as r, open(dest,"wb") as f:
        size=int(r.headers.get("Content-Length","0"))
        if size>cap: raise RuntimeError("archive exceeds byte limit")
        n=0
        while True:
            block=r.read(1024*1024)
            if not block: break
            n+=len(block)
            if n>cap: raise RuntimeError("archive exceeds byte limit")
            f.write(block)
    return n

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--crawl",default="CC-MAIN-2026-47")
    p.add_argument("--shards",type=int,default=1)
    p.add_argument("--offset",type=int,default=0)
    p.add_argument("--max-rows",type=int,default=4000000)
    p.add_argument("--max-mb",type=int,default=650)
    p.add_argument("--local-parquet",nargs="*")
    p.add_argument("--out",default="collector-output")
    p.add_argument("--self-test",action="store_true")
    args=p.parse_args()
    if args.self_test:
        assert candidate("https://example.org/write-for-us")[3]==[("en","guest")]
        assert candidate("https://example.jp/%E3%82%B5%E3%82%A4%E3%83%88%E7%99%BB%E9%8C%B2")[3]==[("ja","directory")]
        assert candidate("https://example.org/write-for-us?token=secret") is None
        assert candidate("https://example.org/users/write-for-us") is None
        assert candidate("https://example.org/some-news") is None
        print("5 candidate checks passed")
        return
    import pyarrow.parquet as pq
    if not re.fullmatch(r"CC-MAIN-\d{4}-\d{2}",args.crawl) or not (1<=args.shards<=4 and 1<=args.max_mb<=2000 and 1<=args.max_rows<=20000000) or args.offset<0:
        raise ValueError("invalid run limits")
    out=pathlib.Path(args.out);out.mkdir(parents=True,exist_ok=True)
    db=sqlite3.connect(out/"candidates.sqlite")
    db.execute("CREATE TABLE IF NOT EXISTS candidates(url TEXT PRIMARY KEY,host TEXT NOT NULL,language_hint TEXT,archive_language TEXT,category TEXT,matched_phrase TEXT,archive TEXT,source_shard TEXT,archive_fetch_time TEXT,status TEXT NOT NULL DEFAULT 'archive_candidate')")
    db.execute("CREATE TABLE IF NOT EXISTS completed_shards(path TEXT PRIMARY KEY, scanned INTEGER)")
    db.execute("CREATE INDEX IF NOT EXISTS candidate_lang_category ON candidates(language_hint,category)")
    db.commit()
    scanned=0; downloaded=0; errors=[]; done=[]
    with tempfile.TemporaryDirectory() as td:
        temp=pathlib.Path(td)
        if args.local_parquet:
            files=[(str(pathlib.Path(x)),True) for x in args.local_parquet[:args.shards]]
        else:
            manifest=temp/"manifest.gz";download("crawl-data/"+args.crawl+"/cc-index-table.paths.gz",manifest,8*1024*1024)
            with gzip.open(manifest,"rt",encoding="utf-8") as f:
                paths=sorted(x.strip() for x in f if x.strip().endswith(".parquet") and "/subset=warc/" in x)
            if not paths: raise RuntimeError("no WARC index shards in manifest")
            # Distributed deterministic sampling, not a claim of random representativeness.
            selected=[paths[(args.offset+int(i*len(paths)/args.shards))%len(paths)] for i in range(args.shards)]
            files=[(x,False) for x in selected]
        for idx,(path,local) in enumerate(files):
            if scanned>=args.max_rows: break
            if db.execute("SELECT 1 FROM completed_shards WHERE path=?",(path,)).fetchone(): continue
            f=pathlib.Path(path) if local else temp/f"shard-{idx}.parquet"
            before=scanned
            try:
                if not local: downloaded+=download(path,f,max(1,args.max_mb*1024*1024-downloaded))
                pf=pq.ParquetFile(f)
                cols=["url","fetch_status","content_languages","fetch_time","content_mime_detected"]
                if not set(cols)<=set(pf.schema_arrow.names): raise RuntimeError("index schema mismatch")
                complete=True
                for batch in pf.iter_batches(batch_size=32768,columns=cols):
                    remaining=args.max_rows-scanned
                    if remaining<=0: complete=False;break
                    if len(batch)>remaining: batch=batch.slice(0,remaining);complete=False
                    scanned+=len(batch)
                    rows=[]
                    for rec in batch.to_pylist():
                        if rec["fetch_status"]!=200 or "html" not in str(rec["content_mime_detected"]).lower(): continue
                        c=candidate(rec["url"] or "")
                        if not c:continue
                        url,host,phrase,matches=c
                        lang,cat=matches[0]
                        rows.append((url,host,lang,str(rec["content_languages"] or ""),cat,phrase,args.crawl,path,str(rec["fetch_time"] or "")))
                    db.executemany("INSERT OR IGNORE INTO candidates(url,host,language_hint,archive_language,category,matched_phrase,archive,source_shard,archive_fetch_time) VALUES(?,?,?,?,?,?,?,?,?)",rows)
                    db.commit()
                    if not complete: break
                if complete: db.execute("INSERT INTO completed_shards VALUES(?,?)",(path,scanned-before));db.commit()
                done.append({"path":path,"rows":scanned-before,"complete":complete})
            except Exception as e:
                errors.append({"path":path,"error":str(e)[:240]})
            finally:
                if not local: f.unlink(missing_ok=True)
    stats={"archive":args.crawl,"scanned_index_rows":scanned,"downloaded_bytes":downloaded,"unique_candidates":db.execute("SELECT COUNT(*) FROM candidates").fetchone()[0],"unique_hosts":db.execute("SELECT COUNT(DISTINCT host) FROM candidates").fetchone()[0],"language_hints":dict(db.execute("SELECT language_hint,COUNT(*) FROM candidates GROUP BY language_hint")),"categories":dict(db.execute("SELECT category,COUNT(*) FROM candidates GROUP BY category")),"shards":done,"errors":errors,"verified_publication_opportunities":0,"actual_published_backlinks":0,"created_utc":datetime.now(timezone.utc).isoformat()}
    (out/"report.json").write_text(json.dumps(stats,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(stats,ensure_ascii=False))
    db.close()
    if not done: raise RuntimeError("no shard processed; see report")
if __name__=="__main__": main()
