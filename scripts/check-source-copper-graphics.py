import math, json, gzip
from pathlib import Path
import pcbnew as pcb
p=Path("native/cm0.kicad_pcb")
board=pcb.LoadBoard(str(p))
center=board.GetBoardEdgesBoundingBox().Centre()
point=lambda p:[(p.x-center.x)/1e6,(center.y-p.y)/1e6]
for o in board.GetDrawings():
 if not o.IsOnCopperLayer():continue
 net=o.GetNetname()
 ends=[o.GetStart(),o.GetEnd()]
 pads=[p for fp in board.GetFootprints() for p in fp.Pads() if p.GetNetname()==net]
 others=[p for p in board.GetTracks() if p.GetNetname()==net]
 print("ORIGINAL_COPPER_ARTWORK",json.dumps({"net":net,"class":o.GetClass(),"shape":o.GetShapeStr(),"width":o.GetWidth()/1e6,"ends":[point(e) for e in ends],"length":o.GetLength()/1e6,"pads":[[p.GetParentFootprint().GetReference(),p.GetNumber(),point(p.GetPosition())] for p in pads],"contacts":[sorted([(round(min(math.dist(point(e),point(t.GetStart())),math.dist(point(e),point(t.GetEnd()))),5),t.GetClass()) for t in others])[:3] for e in ends]}))
