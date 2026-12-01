"""Check an automatically generated route on the original iCE/Pi component lands."""
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import pcbnew as pcb
from source_skew import net_graph, distance

def read_gzip(path):
    return json.loads(gzip.decompress(Path(path).read_bytes()))

work = Path("native")
pcb_path = work / "cm0.kicad_pcb"
assert hashlib.sha256(pcb_path.read_bytes()).hexdigest() == "430a3b232c9b6e8219fbd726fc47128079de88286b93ab543ed676d9634188c1"
assert hashlib.sha256((work / "cm0.kicad_pro").read_bytes()).hexdigest() == "9e60a9fbd0f16d2d2ee73039ab8ebc801579cd1280c9705d12305779e76606ad"
source_board = pcb.LoadBoard(str(pcb_path))
original_track_count = len(list(source_board.GetTracks()))
track_record = re.compile(r"^\t\((?:segment|arc|via)\b.*?^\t\)\s*(?=\n)", re.MULTILINE | re.DOTALL)
bare_board, removed = track_record.subn("", pcb_path.read_text())
assert removed == original_track_count and removed > 0, (removed, original_track_count)
graphics = re.compile(r"^\t\(gr_(?:arc|line|rect|poly|circle)\b.*?^\t\)\s*(?=\n)", re.MULTILINE | re.DOTALL)
removed_graphics = []
def clear_original_interconnect(match):
    block=match[0]
    if not re.search(r'\(layer\s+"(?:F|B|In\d+)\.Cu"\)',block):
        return block
    removed_graphics.append(block)
    return ""
bare_board = graphics.sub(clear_original_interconnect,bare_board)
assert len(removed_graphics)==2 and all(g.lstrip().startswith("(gr_arc") for g in removed_graphics),len(removed_graphics)
assert track_record.search(bare_board) is None
print("SOURCE_INTERCONNECT_REMOVED",json.dumps({"routedPrimitives":removed,"curvedRfFeedSegments":len(removed_graphics)}))
pcb_path.write_text(bare_board)
board = pcb.LoadBoard(str(pcb_path))
center = board.GetBoardEdgesBoundingBox().Centre()
layers = {"top": pcb.F_Cu, "inner1": pcb.In1_Cu, "inner2": pcb.In2_Cu, "bottom": pcb.B_Cu}
circuit = read_gzip("fresh/circuit.json.gz")
layout = read_gzip("circuits/icepi-sbc.json.gz")
selectors = {net["selectorName"]: net["name"] for net in layout["nets"]}
net_names = {n["source_net_id"]: selectors[n["name"]] for n in circuit if n["type"] == "source_net"}
srj = read_gzip("fresh/phase-1-input.json.gz")
traces = read_gzip("fresh/phase-1-output.json.gz")["traces"]
def position(p):
    return pcb.VECTOR2I(center.x + round(p["x"] * 1e6), center.y - round(p["y"] * 1e6))

via_sites = set()
for trace in traces:
    owner = net_names.get(trace["connection_name"])
    ends = [position(trace["route"][i]) for i in (0, -1)]
    lands = {p.GetNetname() for fp in board.GetFootprints() for p in fp.Pads() if p.GetNetname()
             and any(abs(p.GetPosition().x-q.x) <= 2 and abs(p.GetPosition().y-q.y) <= 2 for q in ends)}
    if owner is None:
        assert len(lands) == 1, (trace["pcb_trace_id"], lands)
        owner = next(iter(lands))
    assert not lands or lands == {owner}, (trace["pcb_trace_id"], owner, lands)
    net = board.FindNet(owner)
    assert net
    previous = None
    for p in trace["route"]:
        start = position(p)
        if p["route_type"] == "via":
            key = (net.GetNetCode(), start.x, start.y)
            if key not in via_sites:
                via_sites.add(key)
                via = pcb.PCB_VIA(board)
                via.SetPosition(start)
                via.SetViaType(pcb.VIATYPE_THROUGH)
                via.SetLayerPair(pcb.F_Cu, pcb.B_Cu)
                via.SetWidth(pcb.FromMM(p.get("via_diameter") or srj["minViaPadDiameter"]))
                via.SetDrill(pcb.FromMM(p.get("via_hole_diameter") or srj["minViaHoleDiameter"]))
                via.SetNetCode(net.GetNetCode())
                board.Add(via)
        if previous and position(previous) != start:
            layer = previous.get("layer", previous.get("to_layer"))
            assert layer == p.get("layer", p.get("from_layer")), (trace["pcb_trace_id"], previous, p)
            wire = pcb.PCB_TRACK(board)
            wire.SetStart(position(previous))
            wire.SetEnd(start)
            wire.SetLayer(layers[layer])
            width = previous.get("width") or p.get("width")
            assert width
            wire.SetWidth(pcb.FromMM(width))
            wire.SetNetCode(net.GetNetCode())
            board.Add(wire)
        previous = p
pcb.ZONE_FILLER(board).Fill(board.Zones())
board.BuildConnectivity()
pcb.SaveBoard(str(pcb_path), board)
connected = board.GetConnectivity()
ports = {}
for b in srj["buses"]:
    for path in b.get("lengthMatchingPaths", []):
        ports[path["connectionName"]] = path
connections = {c["name"]: c for c in srj["connections"]}
for bus in srj["buses"]:
    for name in bus["connectionNames"] + bus.get("referenceConnectionNames", []):
        if name in ports:
            continue
        endpoints = connections[name]["pointsToConnect"]
        assert len(endpoints) == 2, (net_names[name], endpoints)
        ports[name] = {"from": endpoints[0], "to": endpoints[1]}
from collections import defaultdict
import heapq
import math
def inspect_shortcuts(name, native, endpoints):
    graph = net_graph(board, native)
    start, end = endpoints
    best, previous = {start: 0}, {}
    queue = [(0, start)]
    while queue:
        length, point = heapq.heappop(queue)
        if point == end: break
        if length != best[point]: continue
        for nxt, span in graph[point].items():
            if length + span < best.get(nxt, math.inf):
                best[nxt] = length + span
                previous[nxt] = point
                heapq.heappush(queue, (length + span, nxt))
    line = []
    point = end
    while point != start:
        line.append((previous[point], point))
        point = previous[point]
    wires = []
    vias = []
    for trace in traces:
        if trace["connection_name"] != name: continue
        for p in trace["route"]:
            if p["route_type"] == "via":
                pos = position(p)
                vias.append((pos.x,pos.y))
        for a,b in zip(trace["route"],trace["route"][1:]):
            p0,p1=position(a),position(b)
            if p0 != p1: wires.append(((p0.x,p0.y),(p1.x,p1.y),layers[a.get("layer",a.get("to_layer"))]))
    def on_segment(p,a,b):
        dx,dy=b[0]-a[0],b[1]-a[1]
        if not dx and not dy: return False
        t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)
        return -1e-5 <= t <= 1.00001 and math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy) < 11
    shortcuts=[]
    pads = [(p.GetPosition().x,p.GetPosition().y) for fp in board.GetFootprints() for p in fp.Pads() if p.GetNetname()==native]
    for a,b in line:
        if a[2]!=b[2] or any(l==a[2] and on_segment(a,p,q) and on_segment(b,p,q) for p,q,l in wires): continue
        nearest = lambda centers: min((math.dist(p,c) for p in (a[:2],b[:2]) for c in centers),default=1e9)/1e6
        shortcuts.append({"physicalChordMm":round(math.dist(a[:2],b[:2])/1e6,5), "layer":board.GetLayerName(a[2]),"viaDistanceMm":round(nearest(vias),5),"padDistanceMm":round(nearest(pads),5)})
    return {"physicalLengthMm":best.get(end),"wireLengthAllBranchesMm":sum(math.dist(a,b)/1e6 for a,b,l in wires),"shortcuts":shortcuts}
measured = {}
details = {}
open_nets = []
for name, path in ports.items():
    native = net_names[name]
    pads = [pad for fp in board.GetFootprints() for pad in fp.Pads() if pad.GetNetname() == native]
    assert len(pads) >= 2
    connected_ids = set()
    pending = [pads[0]]
    while pending:
        item = pending.pop()
        item_id = item.m_Uuid.AsString()
        if item_id in connected_ids: continue
        connected_ids.add(item_id)
        pending.extend(connected.GetConnectedTracks(item))
        pending.extend(connected.GetConnectedPads(item))
    if any(pad.m_Uuid.AsString() not in connected_ids for pad in pads):
        open_nets.append(native)
    endpoints = []
    for end in [path["from"], path["to"]]:
        target = position(end)
        pad = min(pads, key=lambda p: (p.GetPosition().x-target.x)**2+(p.GetPosition().y-target.y)**2)
        true = pad.GetPosition()
        assert abs(true.x-target.x) <= 2 and abs(true.y-target.y) <= 2, (native, true, target)
        endpoints.append((true.x, true.y, layers[end["layer"]]))
    measured[name] = distance(net_graph(board, native), *endpoints)
    details[native] = inspect_shortcuts(name,native,endpoints)
reports = []
for b in srj["buses"]:
    members = [measured[n] for n in b["connectionNames"]]
    references = [measured[n] for n in b.get("referenceConnectionNames", [])]
    assert all(n is not None for n in members + references), b["name"]
    lengths = members + references
    skew = max(lengths) - min(lengths)
    if references and b.get("skewReference") == "references":
        skew = max(abs(m-r) for m in members for r in references)
    passed = min(members) >= b.get("minLength", 0)-1e-6 and max(members) <= b.get("maxLength", float("inf"))+1e-6 and skew <= b.get("maxLengthSkew", float("inf"))+1e-6
    reports.append({"bus": b.get("name", b["busId"]), "passed":passed, "skewMm":skew, "minMm":min(members), "maxMm":max(members)})
subprocess.run(["kicad-cli","pcb","drc","--format","json","--severity-error","--output",str(work/"drc.json"),str(pcb_path)], check=True)
drc = json.loads((work/"drc.json").read_text())
violations = drc.get("violations", [])
summary = {"originalTracksReadAsRoutingInput":0, "footprints":len(list(board.GetFootprints())), "generatedVias":len(via_sites), "connectedDdr":len(ports)-len(open_nets), "checkedDdr":len(ports), "openDdr":open_nets, "passingBuses":sum(r["passed"] for r in reports), "busCount":len(reports), "violationCounts":dict(Counter(v["type"] for v in violations)), "examples":[[v["type"],v.get("description"),v.get("items")] for v in violations[:10]], "timing":reports, "lengths":{net_names[n]:mm for n,mm in measured.items()}}
(work/"verification.json").write_text(json.dumps(summary, indent=2))
print("NATIVE_DDR_AUDIT",json.dumps({k:v for k,v in summary.items() if k not in ["lengths","timing"]}),flush=True)
(work/"physical-shortcuts.json").write_text(json.dumps(details,indent=2))
for n,d in details.items():
    if d["shortcuts"]: print("PHYSICAL_SHORTCUT",n,json.dumps(d),flush=True)
print("NATIVE_FAILED_BUSES",json.dumps([r for r in reports if not r["passed"]]),flush=True)
assert len(ports)==50 and len(reports)==18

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
print("UNMAPPED_RATSNEST",json.dumps(unmapped[:3]))
(work/"unconnected-by-net.json").write_text(json.dumps({"opens":open_by_net,"unmapped":unmapped},indent=2))
