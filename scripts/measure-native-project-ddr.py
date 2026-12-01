from pathlib import Path
import json
import gzip
import pcbnew as pcb
import re
import subprocess

read = lambda p: json.loads(gzip.decompress(Path(p).read_bytes()))
board=pcb.LoadBoard("native/cm0.kicad_pcb")

board.BuildConnectivity()

srj=read("fresh/phase-1-input.json.gz")
circuit=read("fresh/circuit.json.gz")
layout=read("circuits/icepi-sbc.json.gz")
names={n["selectorName"]:n["name"] for n in layout["nets"]}
nets={n["source_net_id"]:names[n["name"]] for n in circuit if n["type"]=="source_net"}
project_path=Path("native/cm0.kicad_pro")
project=json.loads(project_path.read_text())
assert project["board"]["design_settings"]["rules"]["use_height_for_length_calcs"] is True
import hashlib
assert hashlib.sha256(project_path.read_bytes()).hexdigest()=="9e60a9fbd0f16d2d2ee73039ab8ebc801579cd1280c9705d12305779e76606ad"
print("AS_SAVED_PROJECT",project["board"]["design_settings"]["rules"]["use_height_for_length_calcs"])

rules=['(version 1)']
for i,c in enumerate(srj["connections"]):
    if len(c["pointsToConnect"])!=2: continue
    native=nets[c["name"]]
    rules.append(f"""(rule "timing_{i}" (condition "A.NetName == '{native}'") (constraint length (max 0.0001mm)))""")
Path("native/cm0.kicad_dru").write_text("\n".join(rules))
subprocess.run(["kicad-cli","pcb","drc","--format","json","--units","mm","--severity-error","--output","native/project-readings.json","native/cm0.kicad_pcb"],check=True)
report=json.loads(Path("native/project-readings.json").read_text())
readings={}
for v in report["violations"]:
    if v["type"]!="length_out_of_range": continue
    msg=v["description"]
    rule=re.search(r"timing_(\d+)",msg)
    mm=re.search(r"actual\s+([\d.]+)\s*mm",msg)
    if not rule or not mm: raise ValueError(msg)
    readings[srj["connections"][int(rule[1])]["name"]]=float(mm[1])
assert len(readings)==48,(len(readings),[x["description"] for x in report["violations"][:4]])
from source_skew import net_graph, distance
from itertools import combinations
from math import hypot
stack=board.GetStackupOrDefault()
layers={"top":pcb.F_Cu,"inner1":pcb.In1_Cu,"inner2":pcb.In2_Cu,"bottom":pcb.B_Cu}
span=stack.GetLayerDistance(pcb.F_Cu,pcb.B_Cu)/1e6
print("NATIVE_LAYER_HEIGHTS", {l:stack.GetLayerDistance(pcb.F_Cu,z)/1e6 for l,z in layers.items()})
paths={p["connectionName"]:p for b in srj["buses"] for p in b.get("lengthMatchingPaths",[])}
origin=board.GetBoardEdgesBoundingBox().Centre()
def named_clock_path(native,ports,mode):
    g=net_graph(board,native)
    for via in board.GetTracks():
        if via.GetNetname()!=native or not isinstance(via,pcb.PCB_VIA):continue
        point=via.GetPosition()
        for z1,z2 in combinations(via.GetLayerSet().CuStack(),2):
            a=(point.x,point.y,z1);b=(point.x,point.y,z2)
            dz=stack.GetLayerDistance(z1,z2)/1e6 if mode=="used" else span
            g[a][b]=dz;g[b][a]=dz
    ends=[(origin.x+round(p["x"]*1e6),origin.y-round(p["y"]*1e6),layers[p["layer"]]) for p in [ports["from"],ports["to"]]]
    result=distance(g,*ends)
    assert result is not None,(native,ends)
    return result
measured={};used_depths={};counts={}
for conn in srj["connections"]:
    name=conn["name"]
    native=nets[name]
    if len(conn["pointsToConnect"]) != 2:
        measured[name]=named_clock_path(native,paths[name],"barrel")
        used_depths[name]=named_clock_path(native,paths[name],"used")
        continue
    tracks=[t for t in board.GetTracks() if t.GetNetname()==native]
    via_lengths=0
    wire_total=sum(t.GetLength() for t in tracks if not isinstance(t,pcb.PCB_VIA))/1e6
    track=next(t for t in tracks if not isinstance(t,pcb.PCB_VIA))
    mm=readings[name]
    nvia=sum(isinstance(t,pcb.PCB_VIA) for t in tracks)
    counts[native]=dict(native=mm,planar=wire_total,viaCount=nvia)
    measured[name]=mm
    print("PHYSICAL_KICAD_LENGTH",native,round(mm,6),round(wire_total,6),nvia)
def reports(lengths):
    out=[]
    for bus in srj["buses"]:
        members=[lengths[n] for n in bus["connectionNames"]]
        refs=[lengths[n] for n in bus.get("referenceConnectionNames",[])]
        mode=bus.get("skewReference","range")
        skew=max(members+refs)-min(members+refs)
        if mode=="references" and refs: skew=max(abs(m-r) for m in members for r in refs)
        if mode=="mean":
            center=sum(refs or members)/len(refs or members)
            skew=max(abs(x-center) for x in members)
        limit=bus.get("maxLengthSkew")
        passed=(not limit or skew<=limit+1e-6) and min(members)>=bus.get("minLength",0)-1e-6 and max(members)<=bus.get("maxLength",1e6)+1e-6
        out.append({"name":bus.get("name",bus["busId"]),"passed":passed,"mm":skew,"skewLimit":limit,"min":bus.get("minLength"),"max":bus.get("maxLength"),"mode":mode})
    return out
for label,lengths in [("KICAD_PROJECT_TIMING",measured),("PHYSICAL_CLOCK_LAYER_TRAVEL",{**measured,**used_depths})]:
    rows=reports(lengths)
    print(label,json.dumps({"pass":sum(b["passed"] for b in rows),"of":len(rows),"failed":[b for b in rows if not b["passed"]]}))

Path("native/project-timing.json").write_text(json.dumps({"rules":reports(measured),"nets":counts,"throughViaSpan":span,"clockPathBarrel":{nets[n]:measured[n] for n in used_depths},"clockPathUsedLayers":{nets[n]:v for n,v in used_depths.items()}},indent=2))
