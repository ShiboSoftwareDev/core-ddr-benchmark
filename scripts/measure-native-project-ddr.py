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
layers={"top":pcb.F_Cu,"inner1":pcb.In1_Cu,"inner2":pcb.In2_Cu,"bottom":pcb.B_Cu}
# KiCad 9 does not wrap BOARD_STACKUP in its Python bindings.
# Read the layer definitions from the same board consumed by kicad-cli.
def sexpr_at(text,start):
    depth=0
    for m in re.finditer(r'"(?:[^"\\]|\\.)*"|[()]',text[start:]):
        token=m[0]
        if token=='(': depth+=1
        if token==')':
            depth-=1
            if depth==0: return text[start:start+m.end()]
    raise ValueError("Incomplete stackup expression")
board_text=Path("native/cm0.kicad_pcb").read_text()
start=board_text.find("(stackup")
heights={}
if start>=0:
    block=sexpr_at(board_text,start)
    layer_depth=0
    names_to_ids={board.GetLayerName(z):z for z in layers.values()}
    for match in re.finditer(r'\(layer\s+"([^"]+)"',block):
        record=sexpr_at(block,match.start())
        depth=sum(float(v) for v in re.findall(r'\(thickness\s+([\d.Ee+-]+)',record))
        name=match[1]
        if name in names_to_ids: heights[names_to_ids[name]]=layer_depth+depth/2
        layer_depth+=depth
# Independently infer the through-via length KiCad actually added on simple nets.
from statistics import median
barrel_samples=[]
for name,length in readings.items():
    selection=[t for t in board.GetTracks() if t.GetNetname()==nets[name]]
    wires=[t for t in selection if not isinstance(t,pcb.PCB_VIA)]
    vias=[t for t in selection if isinstance(t,pcb.PCB_VIA)]
    if vias and all(v.TopLayer()==pcb.F_Cu and v.BottomLayer()==pcb.B_Cu for v in vias):
        barrel_samples.append((length-sum(t.GetLength() for t in wires)/1e6)/len(vias))
print("NATIVE_KICAD_VIA_SAMPLES",sorted(round(s,5) for s in barrel_samples))
if len(heights)==len(layers):
    span=abs(heights[pcb.B_Cu]-heights[pcb.F_Cu])
else:
    span=median(barrel_samples)
print("NATIVE_LAYER_HEIGHTS",{l:heights.get(z) for l,z in layers.items()},"THROUGH",span)

paths={p["connectionName"]:p for b in srj["buses"] for p in b.get("lengthMatchingPaths",[])}
origin=board.GetBoardEdgesBoundingBox().Centre()
def named_clock_path(native,ports,mode):
    g=net_graph(board,native)
    for via in board.GetTracks():
        if via.GetNetname()!=native or not isinstance(via,pcb.PCB_VIA):continue
        point=via.GetPosition()
        for z1,z2 in combinations(via.GetLayerSet().CuStack(),2):
            a=(point.x,point.y,z1);b=(point.x,point.y,z2)
            dz=abs(heights[z1]-heights[z2]) if mode=="used" and len(heights)==len(layers) else span
            g[a][b]=dz;g[b][a]=dz
    ends=[(origin.x+round(p["x"]*1e6),origin.y-round(p["y"]*1e6),layers[p["layer"]]) for p in [ports["from"],ports["to"]]]
    result=distance(g,*ends)
    assert result is not None,(native,ends)
    return result
measured={};used_depths={};counts={};stackup_paths={}
for conn in srj["connections"]:
    name=conn["name"]
    native=nets[name]
    ends=conn["pointsToConnect"]
    path=paths.get(name,{"from":ends[0],"to":ends[1]})
    stackup_paths[name]=named_clock_path(native,path,"used")
    if len(conn["pointsToConnect"]) != 2:
        measured[name]=named_clock_path(native,paths[name],"barrel")
        used_depths[name]=stackup_paths[name]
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
for label,lengths in [("KICAD_PROJECT_TIMING",measured),("KICAD_NET_LENGTH_WITH_MEASURED_CLOCK_BRANCH",{**measured,**used_depths}),("STACKUP_PAD_TO_PAD",stackup_paths)]:
    rows=reports(lengths)
    print(label,json.dumps({"pass":sum(b["passed"] for b in rows),"of":len(rows),"failed":[b for b in rows if not b["passed"]]}))

Path("native/project-timing.json").write_text(json.dumps({"rules":reports({**measured,**used_depths}),"stackupPadRules":reports(stackup_paths),"stackupPadLengths":{nets[k]:v for k,v in stackup_paths.items()},"nets":counts,"throughViaSpan":span,"clockPathBarrel":{nets[n]:measured[n] for n in used_depths},"clockPathUsedLayers":{nets[n]:v for n,v in used_depths.items()}},indent=2))
