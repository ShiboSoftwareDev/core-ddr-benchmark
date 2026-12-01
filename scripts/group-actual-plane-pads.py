import json
from collections import defaultdict,Counter
from itertools import chain
import pcbnew as pcb
from pathlib import Path
board=pcb.LoadBoard("native/cm0.kicad_pcb")
board.BuildConnectivity()
conn=board.GetConnectivity()
print("CONNECTED_API",[x for x in dir(conn) if 'connect' in x.lower() or 'cluster' in x.lower() or 'island' in x.lower()])
by_net=defaultdict(list)
for fp in board.GetFootprints():
    for pad in fp.Pads():
        if pad.GetNetname(): by_net[pad.GetNetname()].append(pad)
groups_by_net={}
for net,pads in by_net.items():
    if len(pads)<2: continue
    ids={p.m_Uuid.AsString():p for p in pads}
    removed=set()
    groups=[]
    for p in pads:
        if p.m_Uuid.AsString() in removed:continue
        found=set()
        queue=[p]
        while queue:
            item=queue.pop()
            uid=item.m_Uuid.AsString()
            if uid in found:continue
            found.add(uid)
            queue.extend(q for q in conn.GetConnectedPads(item) if q.m_Uuid.AsString() not in found)
            queue.extend(q for q in conn.GetConnectedTracks(item) if q.m_Uuid.AsString() not in found)
        island=found & ids.keys()
        removed |= island
        groups.append(sorted(ids[i].GetParentFootprint().GetReference()+"."+ids[i].GetNumber() for i in island))
    groups.sort(key=len,reverse=True);groups_by_net[net]=groups
    if net.startswith("+") or net in ["GND","/H3/AGND"]:
        print("PHYSICAL_POWER_ISLANDS",json.dumps({"net":net,"total":len(pads),"groups":list(map(len,groups)),"bgas":[[p for p in group if p.split(".")[0] in ["U1","U2","U22"]] for group in groups if any(p.split(".")[0] in ["U1","U2","U22"] for p in group)]}))
print("EXPECTED_OPEN_ITEMS",sum(len(gs)-1 for gs in groups_by_net.values()),"ACTUAL",len(json.loads(Path("native/drc.json").read_text())["unconnected_items"]))
Path("native/pad-islands.json").write_text(json.dumps(groups_by_net))
