from collections import Counter
from pathlib import Path
from statistics import median
import gzip,json
from kicad_source import parse, many, one, components

def read(path):
    return json.loads(gzip.decompress(Path(path).read_bytes()))

tree=parse(Path("measured/cm0.kicad_pcb").read_text())
layout=read("circuits/icepi-sbc.json.gz")
parts={p["name"]:p for p in layout["parts"]}
footprints=components(tree)
assert len(footprints)==len(parts)==280
cx=median(float(f["at"][0])-parts[f["ref"]]["x"] for f in footprints)
cy=median(float(f["at"][1])+parts[f["ref"]]["y"] for f in footprints)
assert all(abs(float(f["at"][0])-parts[f["ref"]]["x"]-cx)<.00001 and abs(float(f["at"][1])+parts[f["ref"]]["y"]-cy)<.00001 for f in footprints)
layers={"F.Cu":"top","In1.Cu":"inner1","In2.Cu":"inner2","B.Cu":"bottom"}
def world(v):
    return {"x":round(float(v[0])-cx,6),"y":round(cy-float(v[1]),6)}
fills=[]
for zone in many(tree,"zone"):
    for poly in many(zone,"filled_polygon"):
        points=[world(q[1:]) for q in many(one(poly,"pts"),"xy")]
        if len(points)>2:fills.append({"layer":layers[one(poly,"layer")[0]],"points":points})
traces=read("generated/after.json.gz")
for file in sorted(Path("measured").glob("extra-routes-*.json.gz")):
    traces+=read(file)
nm=lambda x:round(x*1e6)
point=lambda p:(nm(p["x"]),nm(p["y"]))
ordered=lambda a,b:tuple(sorted((a,b)))
segments=Counter((layers[one(s,"layer")[0]],ordered(point(world(one(s,"start"))),point(world(one(s,"end")))),nm(float(one(s,"width")[0]))) for s in many(tree,"segment"))
produced=Counter()
for t in traces:
    for a,b in zip(t["route"],t["route"][1:]):
        if point(a)!=point(b):
            produced[(a.get("layer",a.get("to_layer")),ordered(point(a),point(b)),nm(a.get("width") or b["width"]))]+=1
nativeVias={point(world(one(v,"at"))) for v in many(tree,"via")}
generatedVias={point(p) for t in traces for p in t["route"] if p["route_type"]=="via"}
assert not many(tree,"arc")
remaining=list((segments-produced).elements())
unmatched=list((produced-segments).elements())
initialDifferences=len(remaining)
maxDelta=0
for item in unmatched:
    candidates=[(max(abs(v-w) for a,b in zip(candidate[1],item[1]) for v,w in zip(a,b)),i) for i,candidate in enumerate(remaining) if candidate[0]==item[0] and candidate[2]==item[2]]
    if not candidates:break
    delta,i=min(candidates)
    if delta>2:break
    maxDelta=max(delta,maxDelta)
    remaining.pop(i)
print("GEOMETRY_ROUNDING",initialDifferences,"pairs within two nanometers",initialDifferences-len(remaining),"largest",maxDelta)
if remaining or len(segments-produced)!=len(produced-segments) or nativeVias!=generatedVias:
    # Read the recorded, verified copper directly if grouping or serialization changed.
    traces=[]
    for i,seg in enumerate(many(tree,"segment")):
        width=float(one(seg,"width")[0]);layer=layers[one(seg,"layer")[0]]
        traces.append({"type":"pcb_trace","pcb_trace_id":"saved-segment-"+str(i),"route":[{**world(one(seg,key)),"route_type":"wire","width":width,"layer":layer} for key in ("start","end")]})
    for i,via in enumerate(many(tree,"via")):
        pos=world(one(via,"at"))
        traces.append({"type":"pcb_trace","pcb_trace_id":"saved-via-"+str(i),"route":[{**pos,"route_type":"wire","layer":"top","width":0.1},{**pos,"route_type":"via","from_layer":"top","to_layer":"bottom","via_diameter":float(one(via,"size")[0]),"via_hole_diameter":float(one(via,"drill")[0])},{**pos,"route_type":"wire","layer":"bottom","width":0.1}]})
    print("IMAGE_USES_SAVED_CONDUCTORS",len(traces))

report=json.loads(Path("measured/drc.json").read_text())
opens=Counter()
for row in report["unconnected_items"]:
    nets={n["name"] for n in layout["nets"] if any("["+n["name"]+"]" in i["description"] for i in row["items"])}
    assert len(nets)==1
    opens[next(iter(nets))]+=1
total=sum(len(n["pins"])>1 for n in layout["nets"])
assert (total-len(opens),sum(opens.values()),len(report["violations"]))==(207,47,0)
print("SAVED_COPPER",json.dumps({"footprints":len(parts),"connected":total-len(opens),"total":total,"opens":sum(opens.values()),"segments":sum(segments.values()),"vias":len(nativeVias),"pours":len(fills)}))
Path("saved-copper.json.gz").write_bytes(gzip.compress(json.dumps({"traces":traces,"fills":fills}).encode()))
