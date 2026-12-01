from pathlib import Path
from collections import Counter
import json,subprocess
import pcbnew as pcb
def quantify(board,file):
    dest=Path("native")/(file+".kicad_pcb")
    pcb.SaveBoard(str(dest),board)
    (dest.with_suffix(".kicad_pro")).write_bytes(Path("native/cm0.kicad_pro").read_bytes())
    subprocess.run(["kicad-cli","pcb","drc","--format","json","--severity-error","--output","native/"+file+".json",str(dest)],check=True)
    drc=json.loads((dest.with_suffix(".json")).read_text())
    by_id={v.m_Uuid.AsString():v.GetNetname() for v in board.GetTracks()}
    by_id.update({p.m_Uuid.AsString():p.GetNetname() for f in board.GetFootprints() for p in f.Pads()})
    by_id.update({z.m_Uuid.AsString():z.GetNetname() for z in board.Zones()})
    ground=[pair for pair in drc["unconnected_items"] if any(by_id.get(i.get("uuid"))=="GND" or "[GND]" in i.get("description","") for i in pair.get("items",[]))]
    def label(t):
        n=t.get("description","")
        if n.startswith("Pad"):return "pad"
        if n.startswith("Track") or n.startswith("Arc"):return "track"
        if n.startswith("Zone"):return "zone"
        if n.startswith("Via"):return "via"
        return n.split()[0] if n else "?"
    patches=[(z.GetLayer(),z.GetFilledPolysList(z.GetLayer()).OutlineCount()) for z in board.Zones() if z.GetNetname()=="GND"]
    print("GROUND_COMPONENTS",json.dumps(dict(stage=file,opens=len(ground),pairs=dict(Counter("/".join(sorted(label(i) for i in p["items"])) for p in ground)),regions=patches,allOpen=len(drc["unconnected_items"]),violations=dict(Counter(x["type"] for x in drc["violations"])),examples=[p["items"] for p in ground[:8]])))
board=pcb.LoadBoard("native/cm0.kicad_pcb")
quantify(board,"produced")
inner=[t for t in board.GetTracks() if not isinstance(t,pcb.PCB_VIA) and t.GetLayer()==pcb.In1_Cu and t.GetNetname()!="GND"]
print("GROUND_PLANE_SIGNAL_COPPER",len(inner),json.dumps(Counter(t.GetNetname() for t in inner)))
for t in inner:board.Remove(t)
pcb.ZONE_FILLER(board).Fill(board.Zones())
board.BuildConnectivity()
quantify(board,"plane-clear-of-signal-tracks")
