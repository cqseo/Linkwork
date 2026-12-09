"""Stream official pay-level-domain vertices and retain a cross-file sample.
Domain inventory, not verified websites, publication opportunities or backlinks.
No origin-site requests, no production database writes.
"""
import collections,gzip,json,pathlib,re,hashlib,sqlite3
from urllib.request import Request,urlopen
from datetime import datetime,timezone
from urllib.parse import urlsplit
import pyarrow as pa
import pyarrow.parquet as pq

RELEASE="cc-main-2026-sep-oct-nov"
SOURCE=f"https://data.commoncrawl.org/projects/hyperlinkgraph/{RELEASE}/domain/{RELEASE}-domain-vertices.txt.gz"
OUT=pathlib.Path("domain-output"); OUT.mkdir(exist_ok=True)
# A periodic sample across the entire source, not a prefix dominated by early suffixes.
STEP=14
MAX_SOURCE_ROWS=160_000_000
MAX_BYTES=1_200_000_000
schema=pa.schema([("node_id",pa.int64()),("domain",pa.string()),("host_count",pa.int32()),("suffix",pa.string())])
writer=pq.ParquetWriter(OUT/"domains.parquet",schema,compression="zstd")
report={"source":SOURCE,"release":RELEASE,"sampling":"every 14th source row, across entire file","source_rows":0,"sample_rows":0,"malformed_sample_rows":0,"source_complete":False,"verified_opportunities":0}
suffixes=collections.Counter()
batch=[]
def flush():
    if batch:writer.write_table(pa.Table.from_pylist(batch,schema=schema));batch.clear()
class Budget:
    def __init__(self,r):self.r=r;self.n=0;self.sha=hashlib.sha256()
    def read(self,n=-1):
        if n<0:n=1024*1024
        x=self.r.read(min(n,MAX_BYTES-self.n+1))
        self.n+=len(x)
        if self.n>MAX_BYTES:raise RuntimeError("compressed download budget exceeded")
        self.sha.update(x);return x
try:
    with urlopen(Request(SOURCE,headers={"User-Agent":"LinkworkArchiveResearch/0.3 (public-data research)"}),timeout=90) as r:
        stream=Budget(r)
        with gzip.GzipFile(fileobj=stream,mode="rb") as z:
            for i,line in enumerate(z,1):
                report["source_rows"]=i
                if i>MAX_SOURCE_ROWS:raise RuntimeError("source row budget exceeded")
                if i%STEP:continue
                try:
                    a,b,c=line.rstrip(b"\r\n").split(b"\t")
                    node=int(a);domain=".".join(reversed(b.decode("utf-8").split("."))).lower()
                    hosts=int(c);suffix=domain.rsplit(".",1)[-1]
                    if not domain or "." not in domain or len(domain)>253 or not suffix or any(ch.isspace() for ch in domain):raise ValueError("invalid domain")
                    batch.append({"node_id":node,"domain":domain,"host_count":hosts,"suffix":suffix})
                    suffixes[suffix]+=1;report["sample_rows"]+=1
                    if len(batch)>=100000:flush()
                except (ValueError,UnicodeError):report["malformed_sample_rows"]+=1
                if i%14_000_000==0:print("progress",i,report["sample_rows"],flush=True)
        report["source_complete"]=True
        report["downloaded_bytes"]=stream.n
        report["source_sha256"]=stream.sha.hexdigest()
except Exception as e:
    report["error"]=str(e)[:250]
finally:
    flush();writer.close()
report["suffix_counts"]=dict(suffixes.most_common())
# DuckDB external distinct verification avoids relying on a source uniqueness assumption.
import duckdb
conn=duckdb.connect()
conn.execute("SET memory_limit='1GB'")
conn.execute("SET temp_directory='domain-output/tmp'")
total,unique,nodes=conn.execute("SELECT count(*),count(DISTINCT domain),count(DISTINCT node_id) FROM read_parquet('domain-output/domains.parquet')").fetchone()
report.update(verified_parquet_rows=total,unique_domains=unique,unique_node_ids=nodes,created_utc=datetime.now(timezone.utc).isoformat())
(OUT/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
print("DOMAIN_RESULT",json.dumps({**report,"suffix_counts":dict(suffixes.most_common(30))}),flush=True)
if not report["source_complete"] or not total:raise RuntimeError("domain extraction incomplete; see report")
