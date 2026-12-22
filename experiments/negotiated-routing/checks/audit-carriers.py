"""Inspect the emitted copper for each constrained point-to-point path."""

import gzip
import json
import math
import sys
from collections import Counter
from itertools import groupby, pairwise
from pathlib import Path

from shapely.geometry import LineString

directory = Path(sys.argv[1])
source = json.load(gzip.open(directory / "memory.json.gz"))
board = json.loads((directory / "circuit.json").read_text())
requests = {c["name"]: c for c in source["connections"]}
traces = [
    e
    for e in board
    if e["type"] == "pcb_trace" and e.get("connection_name") in requests
]
assert Counter(t["connection_name"] for t in traces) == Counter(requests.keys())


def point(p):
    return p["x"], p["y"]


def turn(a, b, c):
    x, y = b[0] - a[0], b[1] - a[1]
    u, v = c[0] - b[0], c[1] - b[1]
    return math.degrees(math.atan2(abs(x * v - y * u), x * u + y * v))


def check_path(trace):
    name = trace["connection_name"]
    request = requests[name]
    route = trace["route"]
    vias = [p for p in route if p["route_type"] == "via"]
    assert len(vias) == 2 and vias[0]["to_layer"] == vias[1]["from_layer"], name
    ends = request["pointsToConnect"]
    assert len(ends) == 2
    assert any(
        all(
            a["layer"] == b["layer"] and math.dist(point(a), point(b)) <= 1e-6
            for a, b in zip(order, [route[0], route[-1]])
        )
        for order in [ends, ends[::-1]]
    ), name
    for a, b in pairwise(route):
        if a["route_type"] == "via" or b["route_type"] == "via":
            assert point(a) == point(b)
    longest_turn = 0
    for layer, run in groupby(route, key=lambda p: p.get("layer")):
        if layer is None:
            continue
        wires = list(run)
        assert all(abs(p["width"] - request["width"]) < 1e-7 for p in wires), name
        points = list(map(point, wires))
        assert len(points) >= 2 and LineString(points).is_simple, name
        for a, b, c in zip(points, points[1:], points[2:]):
            longest_turn = max(longest_turn, turn(a, b, c))
    assert longest_turn < 45.001, (name, longest_turn)
    return {
        "name": name,
        "layer": vias[0]["to_layer"],
        "maxTurnDegrees": longest_turn,
        "viaCount": len(vias),
        "lengthMm": sum(math.dist(point(a), point(b)) for a, b in pairwise(route)),
    }


rows = [check_path(t) for t in traces]
for bus in source["buses"]:
    if not bus.get("allowedLayers"):
        continue
    for r in rows:
        if r["name"] in bus["connectionNames"]:
            assert r["layer"] in bus["allowedLayers"]
report = {
    "traces": len(rows),
    "layerCounts": Counter(r["layer"] for r in rows),
    "maxTurnDegrees": max(r["maxTurnDegrees"] for r in rows),
    "paths": rows,
}
(directory / "carrier-audit.json").write_text(json.dumps(report, indent=2))
print("Checked", len(rows), "paths, largest turn", round(report["maxTurnDegrees"], 4))
