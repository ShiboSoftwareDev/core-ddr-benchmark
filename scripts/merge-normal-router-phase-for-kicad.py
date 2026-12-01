from pathlib import Path
import os,json,gzip
def read(p):return json.loads(gzip.decompress(p.read_bytes()))
inputs=sorted(Path("fresh").glob("phase-*-input.json.gz"),key=lambda f:int(f.name.split("-")[1]))
ddr=next(s for s in map(read,inputs) if any(b.get("maxLengthSkew") is not None for b in s.get("buses",[])))
ddr["buses"]=[b for b in ddr["buses"] if b.get("termination",{}).get("type")!="plane"]
ids=set()
for b in ddr["buses"]:
    if "lengthMatchToConnectionNames" in b:b["referenceConnectionNames"]=b["lengthMatchToConnectionNames"]
    ids.update(b["connectionNames"]+b.get("referenceConnectionNames",[]))
ddr["connections"]=[c for c in ddr["connections"] if c["name"] in ids]
current=read(inputs[-1]);traces=read(Path("result/generated-processor.json.gz"))
base={t["pcb_trace_id"]:t for t in current["traces"]};prior=dict(base);edited=[]
for t in traces:
    repl=t.get("__replaces_pcb_trace_id",t["pcb_trace_id"])
    if repl in base:
        edited.append([repl,base[repl]["connection_name"],t["connection_name"]])
        if repl!=t["pcb_trace_id"]: del base[repl]
    base[t["pcb_trace_id"]]=t
print("PRESERVED_NETS",json.dumps({"original":len(prior),"after":len(base),"updates":len(edited),"priorTimed":len([e for e in edited if e[1] in ids]),"changedTimed":sum(prior[k]["route"]!=base[k]["route"] for k in prior if k in base and prior[k]["connection_name"] in ids)}))
assert len(ids)==50 and len(base)>len(prior)
Path("fresh/phase-1-input.json.gz").write_bytes(gzip.compress(json.dumps(ddr).encode()))
Path("fresh/phase-1-output.json.gz").write_bytes(gzip.compress(json.dumps({"traces":list(base.values())}).encode()))
