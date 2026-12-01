from pathlib import Path
import gzip,json
from collections import Counter
def read(path): return json.loads(gzip.decompress(Path(path).read_bytes()))
base = read("original/phase-1-input.json.gz")
candidates = [read(p) for p in Path("routing-results").glob("phase-*-input.json.gz")]
actual = next(s for s in candidates if len(s.get("buses") or []) == 18)
for k in sorted(base.keys() | actual.keys()):
    a,b=base.get(k),actual.get(k)
    if a==b: continue
    if isinstance(a,list) and isinstance(b,list):
        def key(x): return x.get("name") or x.get("obstacleId") or x.get("busId") or x.get("pcb_trace_id") if isinstance(x,dict) else str(x)
        aa={key(x):x for x in a};bb={key(x):x for x in b}
        match=[n for n in aa if n in bb and aa[n]!=bb[n]]
        fields=Counter(j for n in match for j in aa[n].keys()|bb[n].keys() if aa[n].get(j)!=bb[n].get(j)) if all(isinstance(aa[n],dict) for n in match) else {}
        print("PLANNER_INPUT_DELTA",k,"original",len(a),"current",len(b),"changed",len(match),"fields",fields,"new",list(bb.keys()-aa.keys())[:6],"removed",list(aa.keys()-bb.keys())[:6])
        if k=="obstacles":
            print("ADDED_PHYSICAL_OBSTACLES", [bb[n] for n in list(bb.keys()-aa.keys())[:3]])
    else: print("PLANNER_INPUT_DELTA",k, str(a)[:100], str(b)[:100])
p=Path("routing-results/ddr-complete.json")
if p.exists(): print("COLD_TOMBSTONE",p.read_text())
