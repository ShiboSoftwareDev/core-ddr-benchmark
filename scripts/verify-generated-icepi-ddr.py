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
pcb_path.write_text(bare_board)
board = pcb.LoadBoard(str(pcb_path))
center = board.GetBoardEdgesBoundingBox().Centre()
layers = {"top": pcb.F_Cu, "inner1": pcb.In1_Cu, "inner2": pcb.In2_Cu, "bottom": pcb.B_Cu}
circuit = read_gzip("captured/circuit.json.gz")
layout = read_gzip("circuits/icepi-sbc.json.gz")
selectors = {net["selectorName"]: net["name"] for net in layout["nets"]}
net_names = {n["source_net_id"]: selectors[n["name"]] for n in circuit if n["type"] == "source_net"}
problem = read_gzip("captured/length-matcher-input.json.gz")[0]
srj = problem["input"]
traces = read_gzip("candidate/matched-traces.json.gz")
def position(p):
    return pcb.VECTOR2I(center.x + round(p["x"] * 1e6), center.y - round(p["y"] * 1e6))

via_sites = set()
for trace in traces:
    net = board.FindNet(net_names[trace["connection_name"]])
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
measured = {}
open_nets = []
for name, path in ports.items():
    native = net_names[name]
    pads = [pad for fp in board.GetFootprints() for pad in fp.Pads() if pad.GetNetname() == native]
    assert len(pads) >= 2
    connected_ids = {pad.m_Uuid.AsString() for pad in connected.GetConnectedPads(pads[0])}
    connected_ids.add(pads[0].m_Uuid.AsString())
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
print("NATIVE_FAILED_BUSES",json.dumps([r for r in reports if not r["passed"]]),flush=True)
assert len(ports)==50 and len(reports)==18
