from pathlib import Path
import json,gzip
def read(p): return json.loads(gzip.decompress(p.read_bytes()))
inputs=sorted(Path("fresh").glob("phase-*-input.json.gz"))
ddr=next(read(p) for p in inputs if len(read(p)["connections"])==50 and len(read(p).get("buses") or [])==18)
for b in ddr["buses"]:
    if "lengthMatchToConnectionNames" in b: b["referenceConnectionNames"]=b["lengthMatchToConnectionNames"]
outputs=sorted(Path("fresh").glob("phase-*-output.json.gz"),key=lambda p:int(p.name.split("-")[1]))
last=read(outputs[-1]); initial=json.loads(Path("fresh/summary.json").read_text())["initialCopper"]
assert len(last["traces"])==103 and all(v==0 for v in initial.values()),(len(last["traces"]),initial)
Path("fresh/phase-1-input.json.gz").write_bytes(gzip.compress(json.dumps(ddr).encode()))
Path("fresh/phase-1-output.json.gz").write_bytes(gzip.compress(json.dumps(last).encode()))
