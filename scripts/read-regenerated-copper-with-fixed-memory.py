from pathlib import Path
from collections import Counter
import json,subprocess,pcbnew as pcb
work=Path("native")
board=pcb.LoadBoard("control/cm0.kicad_pcb")
def physical(t):
 if isinstance(t,pcb.PCB_VIA):return ("via",t.GetNetname(),t.GetPosition().x,t.GetPosition().y,t.GetWidth(pcb.F_Cu),t.GetDrillValue())
 a,b=sorted([(t.GetStart().x,t.GetStart().y),(t.GetEnd().x,t.GetEnd().y)])
 return ("wire",t.GetNetname(),t.GetLayer(),a,b,t.GetWidth())
original={physical(t):t.Duplicate() for t in board.GetTracks() if t.IsLocked()}
locked=Counter(physical(t) for t in board.GetTracks() if t.IsLocked())
assert pcb.ImportSpecctraSES(board,"control/cm0.ses")
after=Counter(physical(t) for t in board.GetTracks())
missing=locked-after
print("CONTROL_PRESERVED",sum(locked.values()),sum(missing.values()),"new",sum((after-locked).values()))
if missing:
 # The SES format may omit the fixed geometry already present in its DSN.
 for key,count in missing.items():
  for _ in range(count):board.Add(original[key].Duplicate())
 restored=Counter(physical(t) for t in board.GetTracks())
 assert not (locked-restored)
 print("RETAINED_FIXED_DSN_ITEMS",sum(missing.values()))
pcb.ZONE_FILLER(board).Fill(board.Zones())
board.BuildConnectivity()
pcb.SaveBoard(str(work/"cm0.kicad_pcb"),board)
subprocess.run(["kicad-cli","pcb","drc","--format","json","--severity-error","--output","native/drc.json","native/cm0.kicad_pcb"],check=True)
drc=json.loads((work/"drc.json").read_text())
pads=[p for f in board.GetFootprints() for p in f.Pads() if p.GetAttribute()==pcb.PAD_ATTRIB_SMD]
vias=[t for t in board.GetTracks() if isinstance(t,pcb.PCB_VIA)]
padCenters=[(v.GetNetname(),p.GetParentFootprint().GetReference(),p.GetNumber()) for v in vias for p in pads if p.GetBoundingBox().Contains(v.GetPosition()) and p.HitTest(v.GetPosition())]
print("THROUGH_VIA_CENTER_IN_SMD",len(padCenters),padCenters[:10])
print("CONTROL_COPPER_RULES",dict(Counter(v["type"] for v in drc["violations"])))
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


print("CONTROL_OPEN_NETS",json.dumps(open_by_net))
