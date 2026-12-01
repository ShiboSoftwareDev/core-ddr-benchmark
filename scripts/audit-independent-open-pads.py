import collections, json, re, gzip
from pathlib import Path
report=json.loads(Path("native/drc.json").read_text())
opens=json.loads(Path("native/unconnected-by-net.json").read_text())["opens"]
counts=collections.Counter()
for net in sorted(opens,key=lambda n:-opens[n]):
    items=[]
    for row in report["unconnected_items"]:
        desc=[i.get("description","") for i in row["items"]]
        if not any("["+net+"]" in s for s in desc):continue
        items.append([[s,i["pos"]] for s,i in zip(desc,row["items"])])
        counts[tuple(sorted(s.split(" ")[0] for s in desc))]+=1
    print("KICAD_OPEN_TERMINALS",net,opens[net],json.dumps(items[:45]))
print("KICAD_RATSNEST_ENDPOINTS",str(counts))
