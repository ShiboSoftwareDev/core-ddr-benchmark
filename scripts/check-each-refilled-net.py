from pathlib import Path
from collections import Counter
import json,gzip,subprocess,os,shutil
from hashlib import sha256
layout=json.loads(gzip.decompress(Path("circuits/icepi-sbc.json.gz").read_bytes()))
names={n["name"] for n in layout["nets"] if len(n["pins"])>1}
def opens():
 report=json.loads(Path("native/drc.json").read_text());counts=Counter()
 for row in report["unconnected_items"]:
  keys={n for n in names if any("["+n+"]" in i["description"] for i in row["items"])}
  assert len(keys)==1,row
  counts[next(iter(keys))]+=1
 return counts,Counter(r["type"] for r in report["violations"])
before,_=opens()
if os.environ.get("MODE")=="planes":
 poured={n["name"] for n in layout["nets"] if n["selectorName"] in {p["selectorName"] for p in layout["pours"]}}
 order=sorted(before.keys()&poured,key=lambda n:before[n],reverse=True)
else:order=[n for n in sorted(before,key=before.get) if n!="GND"]
for n in order:
 old,priorErrors=opens()
 if not old[n]:continue
 backups={p:Path("native",p).read_bytes() for p in ("cm0.kicad_pcb","drc.json")}
 completed=subprocess.run(["/usr/bin/python3","-u","scripts/route-layered-copper-components.py"],env={**os.environ,"ROUTE_NET":n},timeout=1500)
 if completed.returncode:raise RuntimeError(n+" failed with "+str(completed.returncode))
 after,errors=opens()
 retained=after[n]<old[n] and not (after-old) and not (errors-priorErrors)
 print("COMPONENT_BRIDGE_DECISION",n,json.dumps({"old":old[n],"new":after[n],"regressions":dict(after-old),"violations":dict(errors),"accept":retained}),flush=True)
 if not retained:
  for p,data in backups.items():Path("native",p).write_bytes(data)
  Path("native","extra-routes-"+sha256(n.encode()).hexdigest()[:10]+".json.gz").unlink(missing_ok=True)
final,errors=opens()
print("AFTER_TRANSACTIONAL_COPPER_ROUTING",json.dumps({"complete":len(names)-len(final),"outOf":len(names),"openConnections":sum(final.values()),"openByNet":dict(final),"copperViolations":dict(errors)}),flush=True)
