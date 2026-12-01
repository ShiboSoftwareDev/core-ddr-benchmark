from pathlib import Path
import gzip,json
def read(p): return json.loads(gzip.decompress(p.read_bytes()))
summary=json.loads(Path("fresh/summary.json").read_text())
assert all(v==0 for v in summary["initialCopper"].values()) and summary["footprints"]==280
inputs=sorted(Path("fresh").glob("phase-*-input.json.gz"))
ddr=next(v for v in map(read,inputs) if any(b.get("maxLengthSkew") is not None for b in v.get("buses",[])))
ddr["buses"]=[b for b in ddr["buses"] if b.get("termination",{}).get("type")!="plane"]
ids=set()
for b in ddr["buses"]:
    if "lengthMatchToConnectionNames" in b: b["referenceConnectionNames"]=b["lengthMatchToConnectionNames"]
    ids.update(b["connectionNames"]+b.get("referenceConnectionNames",[]))
ddr["connections"]=[c for c in ddr["connections"] if c["name"] in ids]
outputs=sorted(Path("fresh").glob("phase-*-output.json.gz"),key=lambda p:int(p.name.split("-")[1]))
last=read(outputs[-1])
assert len(ids)==50 and len(ddr["buses"])==18 and len(last["traces"])>=121,(len(ids),len(ddr["buses"]),len(last["traces"]))
Path("fresh/phase-1-input.json.gz").write_bytes(gzip.compress(json.dumps(ddr).encode()))
Path("fresh/phase-1-output.json.gz").write_bytes(gzip.compress(json.dumps(last).encode()))
