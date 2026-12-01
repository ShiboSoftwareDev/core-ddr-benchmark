from pathlib import Path
from collections import Counter
import json,gzip
design=json.loads(gzip.decompress(Path("circuits/icepi-sbc.json.gz").read_bytes()))
names={n["name"] for n in design["nets"]}
def get(folder):
 report=json.loads(Path(folder,"drc.json").read_text())
 rows={}
 for pair in report["unconnected_items"]:
  items=pair["items"]
  key=next((n for n in names if any("["+n+"]" in i["description"] for i in items)),None)
  rows.setdefault(key,[]).append([(i["description"],i.get("pos"),i.get("uuid")) for i in items])
 return rows
for d in ["reachable","initial","moved"]:
 pairs=get(d)
 print("KICAD_BY_NET",d,json.dumps({k:len(v) for k,v in pairs.items()}))
 for n,connections in pairs.items():
  if d=="reachable" or n in ("+5V","GND") and d=="moved":
   print("OPEN_ENDPOINTS",d,n,json.dumps(connections))
