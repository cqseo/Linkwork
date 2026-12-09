"""Bounded archive / entity sample collection; no live publishing or production writes."""
import gzip, io, json, csv, pathlib, sqlite3, sys, time
from urllib.request import Request, urlopen
from urllib.parse import urlsplit, urljoin, urlencode
from datetime import datetime, timezone
from contextlib import contextmanager
from warcio.archiveiterator import ArchiveIterator

OUT=pathlib.Path("source-output")
OUT.mkdir(exist_ok=True)
BASE="https://data.commoncrawl.org/"
CRAWL="CC-MAIN-2026-47"
GRAPH="cc-main-2026-sep-oct-nov"
UA="LinkworkArchiveResearch/0.2 (public-data research; https://github.com/cqseo/Linkwork)"
REPORT={}
def req(url,cap=None,accept=None):
    h={"User-Agent":UA}
    if cap: h["Range"]=f"bytes=0-{cap-1}"
    if accept: h["Accept"]=accept
    return urlopen(Request(url,headers=h),timeout=45)
def read_small(url,cap=4_000_000):
    with req(url) as r:
        b=r.read(cap+1)
        if len(b)>cap: raise ValueError("manifest/query over limit")
        return b
class Budget(io.RawIOBase):
    def __init__(self,r,limit): self.r=r;self.limit=limit;self.n=0
    def readable(self): return True
    def readinto(self,b):
        if self.n>=self.limit:return 0
        x=self.r.read(min(len(b),self.limit-self.n))
        b[:len(x)]=x;self.n+=len(x);return len(x)
@contextmanager
def compressed(url,cap):
    with req(url,cap) as r:
        b=Budget(r,cap)
        with gzip.GzipFile(fileobj=io.BufferedReader(b)) as z:yield z,b
def public_url(s):
    try:
        u=urlsplit(s)
        if u.scheme not in ('http','https') or not u.hostname or u.username or u.password or u.query or u.fragment or u.port:return None
        if len(s)>600 or len(u.path.split('/'))>12:return None
        if any(x in u.path.lower().split('/') for x in ('login','account','users','user','admin','logout','checkout','reset','token','private')):return None
        host=u.hostname.encode('idna').decode().lower()
        if '.' not in host or host.replace('.','').isdigit():return None
        return u._replace(netloc=host).geturl()
    except (ValueError,UnicodeError):return None
def paths(path):
    return [s for s in gzip.decompress(read_small(BASE+path)).decode().splitlines() if s and not s.startswith('/') and '..' not in s.split('/')]
def graph():
    root=f"projects/hyperlinkgraph/{GRAPH}/host/"
    manifest={}
    for kind in ('vertices','edges'):
        manifest[kind]=paths(root+f"{GRAPH}-host-{kind}.paths.gz")
    (OUT/'graph-manifest.json').write_text(json.dumps(manifest,indent=2))
    # Vertices and edges are separate numbered ID relations. Do not invent host mapping.
    db=sqlite3.connect(OUT/'graph.sqlite')
    db.executescript("CREATE TABLE vertices(id INTEGER PRIMARY KEY,host TEXT NOT NULL); CREATE TABLE edges(source_id INTEGER,target_id INTEGER,PRIMARY KEY(source_id,target_id)) WITHOUT ROWID;")
    downloaded=0; status={}
    for kind,table in [('vertices','vertices'),('edges','edges')]:
        path=manifest[kind][0];n=0;buf=[]
        with compressed(BASE+path,64*1024*1024) as (z,b):
            try:
                for line in z:
                    parts=line.decode('utf-8','replace').strip().split('\t')
                    if len(parts)<2:continue
                    try:
                        row=(int(parts[0]),'.'.join(reversed(parts[1].split('.')))) if kind=='vertices' else (int(parts[0]),int(parts[1]))
                    except ValueError:continue
                    buf.append(row);n+=1
                    if len(buf)==10000:db.executemany(f"INSERT OR IGNORE INTO {table} VALUES(?,?)",buf);db.commit();buf=[]
                    if n>=1000000:break
            except (EOFError,OSError) as e: status[kind+"_end"]=str(e)[:150]
            db.executemany(f"INSERT OR IGNORE INTO {table} VALUES(?,?)",buf);db.commit()
            downloaded+=b.n
        status[kind+'_source']=path
    status.update(vertices=db.execute('SELECT COUNT(*) FROM vertices').fetchone()[0],edges=db.execute('SELECT COUNT(*) FROM edges').fetchone()[0],resolved_both=db.execute('SELECT COUNT(*) FROM edges e JOIN vertices v ON v.id=e.source_id JOIN vertices t ON t.id=e.target_id').fetchone()[0],downloaded_bytes=downloaded)
    db.close();return status
def wat():
    manifest=paths(f"crawl-data/{CRAWL}/wat.paths.gz")
    path=manifest[len(manifest)//2]
    db=sqlite3.connect(OUT/'wat.sqlite')
    db.execute("CREATE TABLE edges(source_url TEXT,target_url TEXT,anchor TEXT,rel TEXT,captured TEXT,archive TEXT,PRIMARY KEY(source_url,target_url)) WITHOUT ROWID")
    n=0;buf=[];seen=0;err=None
    with compressed(BASE+path,64*1024*1024) as (z,b):
        # ArchiveIterator receives the decompressed WARC stream.
        try:
            for rec in ArchiveIterator(z,arc2warc=True):
                if rec.rec_type!='metadata':continue
                seen+=1
                raw=rec.content_stream().read(8*1024*1024+1)
                if len(raw)>8*1024*1024:continue
                try:
                    e=json.loads(raw)['Envelope']
                    h=e.get('WARC-Header-Metadata',{})
                    if h.get('WARC-Type')!='response':continue
                    src=public_url(h.get('WARC-Target-URI',''))
                    if not src:continue
                    html=e.get('Payload-Metadata',{}).get('HTTP-Response-Metadata',{}).get('HTML-Metadata',{})
                    for link in html.get('Links',[]):
                        if link.get('path')!='A@/href':continue
                        target=public_url(urljoin(src,link.get('url','')))
                        if not target or urlsplit(src).hostname==urlsplit(target).hostname:continue
                        rel=link.get('rel')
                        if not isinstance(rel,str):rel='unknown'
                        buf.append((src,target,str(link.get('text',''))[:160],rel,h.get('WARC-Date',''),path));n+=1
                        if n>=100000:break
                    if len(buf)>=1000:db.executemany('INSERT OR IGNORE INTO edges VALUES(?,?,?,?,?,?)',buf);db.commit();buf=[]
                    if n>=100000 or seen>=20000:break
                except (KeyError,ValueError,TypeError):continue
        except Exception as e:err=str(e)[:200]
        db.executemany('INSERT OR IGNORE INTO edges VALUES(?,?,?,?,?,?)',buf);db.commit()
        result={'source':path,'records_seen':seen,'unique_edges':db.execute('SELECT COUNT(*) FROM edges').fetchone()[0],'downloaded_bytes':b.n,'stream_end':err}
    db.close();return result
def wikidata():
    # Bounded public structured-data query for named types and multiple countries.
    # Organization websites are not verified posting opportunities.
    query="""SELECT DISTINCT ?item ?website ?country ?type WHERE {
 VALUES ?country { wd:Q17 wd:Q33 wd:Q183 wd:Q142 wd:Q884 wd:Q865 wd:Q30 wd:Q29 }
 VALUES ?type { wd:Q33506 wd:Q7075 wd:Q163740 wd:Q43229 }
 ?item wdt:P31 ?type; wdt:P17 ?country; wdt:P856 ?website.
} LIMIT 1500"""
    endpoint='https://query.wikidata.org/sparql?'+urlencode({'query':query,'format':'json'})
    with req(endpoint,accept='application/sparql-results+json') as r:
        raw=r.read(4_000_001)
        if len(raw)>4_000_000:raise ValueError('query result too large')
        data=json.loads(raw)
    rows=[]
    for x in data['results']['bindings']:
        u=public_url(x['website']['value'])
        if u:rows.append({'qid':x['item']['value'].rsplit('/',1)[-1],'website':u,'country_qid':x['country']['value'].rsplit('/',1)[-1],'type_qid':x['type']['value'].rsplit('/',1)[-1]})
    with (OUT/'wikidata.jsonl').open('w',encoding='utf-8') as f:
        for x in rows:f.write(json.dumps(x,ensure_ascii=False)+'\n')
    return {'records':len(rows),'unique_websites':len({x['website'] for x in rows}),'countries':sorted({x['country_qid'] for x in rows}),'source':'https://query.wikidata.org/sparql','license':'CC0'}
for name,func in [('web_graph',graph),('wat',wat),('wikidata',wikidata)]:
    try:REPORT[name]=func()
    except Exception as e:REPORT[name]={'error':str(e)[:300]}
    print(name,json.dumps(REPORT[name],ensure_ascii=False),flush=True)
    (OUT/'report.json').write_text(json.dumps(REPORT,ensure_ascii=False,indent=2))
REPORT['created_utc']=datetime.now(timezone.utc).isoformat()
(OUT/'report.json').write_text(json.dumps(REPORT,ensure_ascii=False,indent=2))
