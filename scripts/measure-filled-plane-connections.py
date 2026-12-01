import json,math
from pathlib import Path
from collections import defaultdict
import pcbnew as p
board=p.LoadBoard("native/cm0.kicad_pcb")
board.BuildConnectivity()
connectivity=board.GetConnectivity()
bypads=defaultdict(list);all_by_net=defaultdict(list)
for fp in board.GetFootprints():
    for pad in fp.Pads():
        if pad.GetNetname():
            bypads[pad.GetNetname()].append(pad);all_by_net[pad.GetNetname()].append(pad)
for tr in board.GetTracks(): all_by_net[tr.GetNetname()].append(tr)
zones=defaultdict(list)
for z in board.Zones():
    for layer in z.GetLayerSet().Seq():
        polys=z.GetFilledPolysList(layer)
        for i in range(polys.OutlineCount()): zones[z.GetNetname()].append((layer,polys,i,z))
results={}
for net,pads in bypads.items():
    if len(pads)<2: continue
    ids={q.m_Uuid.AsString():q for q in pads}
    parent={}
    def root(a):
        if a not in parent:parent[a]=a
        while a!=parent[a]:a,parent[a]=parent[a],parent[parent[a]]
        return a
    def join(a,b):parent[root(a)]=root(b)
    for item in all_by_net[net]:
        uid=item.m_Uuid.AsString()
        for q in list(connectivity.GetConnectedPads(item))+list(connectivity.GetConnectedTracks(item)):
            join(uid,q.m_Uuid.AsString())
        for j,(layer,polys,index,zone) in enumerate(zones[net]):
            if not item.IsOnLayer(layer):continue
            if item.Type()==p.PCB_TRACE_T or item.Type()==p.PCB_ARC_T:
                samples=[item.GetStart(),item.GetEnd(),item.GetCenter()]
            else:samples=[item.GetPosition()]
            if any(polys.Contains(pt,index) for pt in samples):join(uid,("zone",j))
    grouped=defaultdict(list)
    for uid,pad in ids.items():grouped[root(uid)].append(pad.GetParentFootprint().GetReference()+"."+pad.GetNumber())
    ordered=sorted(grouped.values(),key=len,reverse=True);results[net]=ordered
    if net in ["GND","+1V5","+1V2_SYSTEM","+3V3_IO","+1V1_CPUX"]:print("FILLED_RAIL",net,"groups",len(ordered),"open",len(ordered)-1,"counts",list(map(len,ordered))[:12],"bgas",[[pad for pad in grp if pad.split(".")[0] in ["U1","U2","U22"]] for grp in ordered[:4]])
actual=json.loads(Path("native/drc.json").read_text())["unconnected_items"]
print("ZONE_CONNECTIVITY_TOTAL",sum(len(g)-1 for g in results.values()),"ratsnest",len(actual),"complete",sum(len(g)==1 for g in results.values()),"total",len(results))
Path("native/with-zones.json").write_text(json.dumps(results))
