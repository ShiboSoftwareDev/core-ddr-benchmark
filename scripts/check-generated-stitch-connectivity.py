from pathlib import Path
from collections import Counter
import subprocess,json,gzip,pcbnew as pcb
work=Path("native")
board=pcb.LoadBoard(str(work/"cm0.kicad_pcb"))
center=board.GetBoardEdgesBoundingBox().Centre()
read=lambda p:json.loads(gzip.decompress(Path(p).read_bytes()))
circuit=read("fresh/circuit.json.gz")
layout=read("circuits/icepi-sbc.json.gz")
names={n["selectorName"]:n["name"] for n in layout["nets"]}
nets={n["source_net_id"]:names[n["name"]] for n in circuit if n["type"]=="source_net"}
vias=json.loads(Path("fresh/generated-stitches.json").read_text())
for v in vias:
    via=pcb.PCB_VIA(board)
    via.SetPosition(pcb.VECTOR2I(center.x+round(v["x"]*1e6),center.y-round(v["y"]*1e6)))
    via.SetViaType(pcb.VIATYPE_THROUGH)
    via.SetLayerPair(pcb.F_Cu,pcb.B_Cu)
    via.SetWidth(pcb.FromMM(v["outer_diameter"]))
    via.SetDrill(pcb.FromMM(v["hole_diameter"]))
    via.SetNetCode(board.FindNet(nets[v["source_net_id"]]).GetNetCode())
    board.Add(via)
pcb.ZONE_FILLER(board).Fill(board.Zones())
board.BuildConnectivity()
pcb.SaveBoard(str(work/"cm0.kicad_pcb"),board)
subprocess.run(["kicad-cli","pcb","drc","--format","json","--severity-error","--output","native/drc.json","native/cm0.kicad_pcb"],check=True)
drc=json.loads((work/"drc.json").read_text())
print("STITCHING_COPPER_RULES",dict(Counter(v["type"] for v in drc["violations"])))
by_id = {p.m_Uuid.AsString():p.GetNetname() for fp in board.GetFootprints() for p in fp.Pads()}
by_id.update({p.m_Uuid.AsString():p.GetNetname() for p in board.GetTracks()})
by_id.update({z.m_Uuid.AsString():z.GetNetname() for z in board.Zones()})
pad_counts = Counter(p.GetNetname() for fp in board.GetFootprints() for p in fp.Pads() if p.GetNetname())
required = {n for n,c in pad_counts.items() if c >= 2}
open_by_net = Counter()
unmapped = []
for item in drc.get("unconnected_items", []):
    owners = {by_id.get(x.get("uuid")) for x in item.get("items", [])} - {None}
    if not owners:
        for x in item.get("items", []):
            label = x.get("description", "")
            owners.update(n for n in required if "["+n+"]" in label)
    if len(owners) == 1:
        open_by_net[next(iter(owners))] += 1
    else:
        unmapped.append(item)
print("FULL_BOARD_CONNECTIVITY", json.dumps({"multiPadNets":len(required),"physicallyComplete":len(required-set(open_by_net)),"openPairs":sum(open_by_net.values()),"unmapped":len(unmapped),"rails":{n:c for n,c in open_by_net.items() if n in ("GND","+1V5")}}))

print("PHYSICAL_STITCHED_OPEN_NETS",json.dumps(open_by_net))
