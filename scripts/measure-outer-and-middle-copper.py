from pathlib import Path
from collections import Counter
import gzip,json,subprocess,shutil
import pcbnew as pcb
r=lambda p:json.loads(gzip.decompress(Path(p).read_bytes()))
board=pcb.LoadBoard("native/cm0.kicad_pcb")
via=[v for v in board.GetTracks() if isinstance(v,pcb.PCB_VIA)]
pads=[p for f in board.GetFootprints() for p in f.Pads() if p.GetAttribute()==pcb.PAD_ATTRIB_SMD]
entries=[(v.GetNetname(),p.GetParentFootprint().GetReference(),p.GetNumber()) for v in via for p in pads if p.GetBoundingBox().Contains(v.GetPosition()) and p.HitTest(v.GetPosition())]
print("ORIGINAL_TSX_GENERATED_VIAS_INSIDE_SMD",len(entries),entries,flush=True)
model=r("model/input.json.gz");circuit=r("fresh/circuit.json.gz")
layout=r("circuits/icepi-sbc.json.gz");labels={n["selectorName"]:n["name"] for n in layout["nets"]}
names={n["source_net_id"]:labels[n["name"]] for n in circuit if n["type"]=="source_net"}
readings=json.loads(Path("native/project-timing.json").read_text())
depth=model["copperLayerDepthsMm"]
cu=[v for v in next(e for e in circuit if e["type"]=="pcb_stackup")["layers"] if v["layer_type"]=="copper"]
outer={**depth,cu[0]["layer"]:depth[cu[0]["layer"]]-cu[0]["thickness"]/2,cu[-1]["layer"]:depth[cu[-1]["layer"]]+cu[-1]["thickness"]/2}
# A copy with height disabled isolates KiCad's horizontal path calculation.
# The accepted-board measurements above always use the unmodified project.
tmp=Path("zero-height-probe");tmp.mkdir(exist_ok=True)
for f in ("cm0.kicad_pro","cm0.kicad_pcb","cm0.kicad_dru"):shutil.copyfile(Path("native",f),tmp/f)
project=json.loads((tmp/"cm0.kicad_pro").read_text());project["board"]["design_settings"]["rules"]["use_height_for_length_calcs"]=False;(tmp/"cm0.kicad_pro").write_text(json.dumps(project))
subprocess.run(["kicad-cli","pcb","drc","--format","json","--units","mm","--severity-error","--output",str(tmp/"drc.json"),str(tmp/"cm0.kicad_pcb")],check=True)
import re
zero={}
for v in json.loads((tmp/"drc.json").read_text())["violations"]:
 if v["type"]!="length_out_of_range":continue
 g=re.search(r"timing_(\d+)",v["description"]);length=re.search(r"actual\s+([\d.]+)\s*mm",v["description"])
 if g and length:zero[names[model["connections"][int(g[1])]["name"]]]=float(length[1])
traces=r("model/output.json.gz")["traces"];measured=[]
for t in traces:
 name=names.get(t["connection_name"])
 if name not in readings["nets"] or name not in zero:continue
 vs=[p for p in t["route"] if p["route_type"]=="via"]
 def barrel(h):return sum(abs(h[p["from_layer"]]-h[p["to_layer"]]) for p in vs)
 total=readings["nets"][name]["native"];nn=readings["nets"][name]
 measured.append({"net":name,"layers":[[p["from_layer"],p["to_layer"]] for p in vs],"kicad":total,"center":readings["stackupPadLengths"][name],"kicadBarrels":total-zero[name],"modeledBarrels":barrel(outer),"centerBarrels":barrel(depth),"kicadPlanar":zero[name],"wireSum":nn["planar"]})
print("KICAD_SURFACE_STOPS",outer,"matching spans",sum(abs(m["kicadBarrels"]-m["modeledBarrels"])<.0002 for m in measured),"of",len(measured),flush=True)
for m in measured:
 if "DQS" in m["net"] or abs(m["kicad"]-m["center"])>.08:print("LENGTH_SOURCE",json.dumps(m),flush=True)
Path("native/project-length-components.json").write_text(json.dumps(measured,indent=2))
