import pcbnew as p
import json
from pathlib import Path
b=p.LoadBoard("native/cm0.kicad_pcb")
b.BuildConnectivity()
c=b.GetConnectivity()
for f in ["GetConnectedItems","GetConnectedItemsAtAnchor","GetConnectivityAlgo","GetUnconnectedCount","RunOnUnconnectedEdges"]:
 print("API",f,getattr(c,f).__doc__)
print("FILL_API",p.SHAPE_POLY_SET.Contains.__doc__,p.SHAPE_POLY_SET.Collide.__doc__)
print("ZONES_ON_BOARD",[(z.GetNetname(),z.GetIsFilled(),[(b.GetLayerName(l),z.GetFilledPolysList(l).OutlineCount()) for l in z.GetLayerSet().Seq()]) for z in b.Zones()][:30])
print("SWIG_TYPE_MASKS",[x for x in dir(p) if x.startswith("PCB_") and ("ZONE" in x or "ITEM" in x)])
