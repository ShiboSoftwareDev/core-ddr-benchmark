"""Cross-check exported geometry against each original pad, without trusting endpoint labels."""

import gzip
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import shapely as geom
from shapely.affinity import rotate

directory = Path(sys.argv[1])
board = json.loads((directory / "circuit.json").read_text())
srj = json.load(gzip.open(directory / "memory.json.gz"))
groups = json.loads((directory / "terminal-groups.json").read_text())
owners = {pin["id"]: group["key"] for group in groups for pin in group["pins"]}
trace_net = {
    e["source_trace_id"]: e["subcircuit_connectivity_map_key"]
    for e in board
    if e["type"] == "source_trace"
}
trace_net.update(
    {
        e["source_net_id"]: e["subcircuit_connectivity_map_key"]
        for e in board
        if e["type"] == "source_net"
    }
)
via_net = {
    e["pcb_trace_id"]: trace_net[e["source_trace_id"]]
    for e in board
    if e["type"] == "pcb_trace"
}
shapes, radii, nets, layers, kinds = [], [], [], [], []


def add(shape, radius, owner, spans, kind):
    shapes.append(shape)
    radii.append(radius)
    nets.append(owner)
    layers.append(set(spans))
    kinds.append(kind)


def xy(p):
    return (p["x"], p["y"])


def pad_shape(p):
    if p["shape"] == "polygon":
        return geom.Polygon(list(map(xy, p["points"]))), 0.0
    if p["shape"] == "circle":
        radius = p["radius"] if "radius" in p else p["outer_diameter"] / 2
        return geom.Point(*xy(p)), radius
    x, y = xy(p)
    if p["shape"] == "pill":
        w, h = p["outer_width"] / 2, p["outer_height"] / 2
        radius = min(w, h)
        dx, dy = w - radius, h - radius
        if dx == dy == 0:
            return geom.Point(x, y), radius
        centerline = geom.LineString([(x - dx, y - dy), (x + dx, y + dy)])
        return rotate(centerline, p.get("ccw_rotation", 0)), radius
    w = p.get("rect_pad_width", p.get("width")) / 2
    h = p.get("rect_pad_height", p.get("height")) / 2
    radius = min(w, h, p.get("corner_radius", 0))
    rect = geom.box(x - w + radius, y - h + radius, x + w - radius, y + h - radius)
    return rotate(rect, p.get("ccw_rotation", 0)), radius


outline = geom.Polygon(list(map(xy, srj["outline"])))
assert outline.is_valid
edge_components = {
    c["pcb_component_id"]
    for c in board
    if c["type"] == "pcb_component" and c.get("is_allowed_to_be_off_board")
}
edge_lands = defaultdict(list)
castellations = {}


def add_pad(p, owner, spans):
    shape, radius = pad_shape(p)
    component = p.get("pcb_component_id")
    if component not in edge_components:
        add(shape, radius, owner, spans, "pad")
        return
    copper = shape.buffer(radius, quad_segs=96) if radius else shape
    if outline.covers(copper):
        assert copper.distance(outline.boundary) + 1e-6 >= srj["minBoardEdgeClearance"]
        add(shape, radius, owner, spans, "pad")
        return
    # A cut barrel must conduct through the part of its annulus left after milling.
    port = p["pcb_port_id"]
    clipped = copper.intersection(outline)
    assert not clipped.is_empty and owner
    if p["type"] == "pcb_plated_hole":
        drill = geom.Point(*xy(p)).buffer(p["hole_diameter"] / 2, quad_segs=96)
        assert drill.crosses(outline.boundary) and port not in castellations
        clipped = clipped.difference(drill)
        assert clipped.geom_type == "Polygon"
        castellations[port] = clipped
    else:
        edge_lands[port].append((p["layer"], clipped))
    add(clipped, 0.0, owner, spans, "pad")


exclusions = [p for p in board if p["type"] == "pcb_keepout"]
for p in board:
    kind = p["type"]
    if kind in {"pcb_smtpad", "pcb_plated_hole"}:
        owner = owners.get(p.get("pcb_port_id"))
        spans = p["layers"] if kind == "pcb_plated_hole" else [p["layer"]]
        add_pad(p, owner, spans)
    if kind == "pcb_via":
        add(
            geom.Point(*xy(p)),
            p["outer_diameter"] / 2,
            via_net[p["pcb_trace_id"]],
            p["layers"],
            "via",
        )
    if kind == "pcb_trace":
        for a, b in zip(p["route"], p["route"][1:]):
            if a["route_type"] != "wire" or b["route_type"] != "wire":
                continue
            assert a["layer"] == b["layer"]
            if xy(a) == xy(b):
                continue
            add(
                geom.LineString([xy(a), xy(b)]),
                a["width"] / 2,
                via_net[p["pcb_trace_id"]],
                [a["layer"]],
                "wire",
            )
    if kind == "pcb_copper_pour":
        boundary = p["brep_shape"]
        polygon = geom.Polygon(
            list(map(xy, boundary["outer_ring"]["vertices"])),
            [list(map(xy, h["vertices"])) for h in boundary["inner_rings"]],
        )
        valid = geom.make_valid(polygon)
        for zone in exclusions:
            if p["layer"] not in zone["layers"]:
                continue
            assert zone["shape"] == "rect"
            x, y = xy(zone["center"])
            w, h = zone["width"] / 2, zone["height"] / 2
            keepout = geom.box(x - w, y - h, x + w, y + h)
            assert valid.intersection(keepout).area < 1e-10, zone["pcb_keepout_id"]
        for piece in geom.get_parts(valid):
            if piece.geom_type == "Polygon":
                add(piece, 0, trace_net[p["source_net_id"]], [p["layer"]], "pour")
assert set(edge_lands) == set(castellations)
for port, lands in edge_lands.items():
    assert {layer for layer, _ in lands} == {"top", "bottom"}
    assert all(land.intersection(castellations[port]).area > 0 for _, land in lands)
print("Castellated pins verified after clipping to outline", len(castellations))
parent = list(range(len(nets)))


def root(k):
    while parent[k] != k:
        parent[k] = parent[parent[k]]
        k = parent[k]
    return k


tree = geom.STRtree(shapes)
shorts = []
tolerance = 1e-6
minima = {}


def record(kind, gap, required):
    minima[kind] = min(minima.get(kind, float("inf")), float(gap))
    if gap + tolerance < required:
        raise AssertionError((kind, gap, required))


clearances = {
    "pad-pad": srj["minPadEdgeToPadEdgeClearance"],
    "pad-via": srj["minViaEdgeToPadEdgeClearance"],
}
trace_clearance = srj["minTraceToPadEdgeClearance"]
radius_sum = 2 * max(radii)
search_distance = radius_sum + max(trace_clearance, *clearances.values())
for i, j in zip(*tree.query(shapes, predicate="dwithin", distance=search_distance)):
    if j >= i or not layers[i].intersection(layers[j]):
        continue
    gap = shapes[i].distance(shapes[j]) - radii[i] - radii[j]
    if nets[i] != nets[j] and gap > 1e-7:
        kind = "-".join(sorted((kinds[i], kinds[j])))
        record(kind, gap, clearances.get(kind, trace_clearance))
    if gap > 1e-7:
        continue
    if nets[i] and nets[i] == nets[j]:
        parent[root(i)] = root(j)
    elif nets[i] or nets[j]:
        shorts.append((kinds[i], kinds[j], nets[i], nets[j], round(float(gap), 5)))

for shape, radius, kind in zip(shapes, radii, kinds):
    if kind not in ("wire", "via"):
        continue
    assert outline.covers(shape)
    record(
        "edge-" + kind,
        shape.distance(outline.boundary) - radius,
        srj["minBoardEdgeClearance"],
    )

drills = []
for item in board:
    if item["type"] not in {"pcb_hole", "pcb_plated_hole", "pcb_via"}:
        continue
    center = geom.Point(*xy(item))
    if item.get("shape") == "pill":
        center, radius = pad_shape(
            {
                **item,
                "outer_width": item["hole_width"],
                "outer_height": item["hole_height"],
            }
        )
    else:
        radius = item["hole_diameter"] / 2
    drills.append((center, radius, item["type"]))
    if item["type"] != "pcb_hole":
        continue
    distance = radius + max(radii) + srj["minTraceToHoleEdgeClearance"]
    for i in tree.query(center, predicate="dwithin", distance=distance):
        if kinds[i] in ("wire", "via"):
            record(
                "hole-" + kinds[i],
                shapes[i].distance(center) - radius - radii[i],
                srj["minTraceToHoleEdgeClearance"],
            )
for i, (point, radius, kind) in enumerate(drills):
    for target, other, name in drills[:i]:
        limit = srj["minPlatedHoleDrillEdgeToDrillEdgeClearance"]
        if kind == name == "pcb_via":
            limit = srj["minViaHoleEdgeToViaHoleEdgeClearance"]
        record("drill-drill", point.distance(target) - radius - other, limit)
islands = defaultdict(set)
for i, k in enumerate(nets):
    if k:
        islands[k].add(root(i))
open_nets = {k: len(roots) for k, roots in islands.items() if len(roots) > 1}
missing = {g["key"] for g in groups} - islands.keys()
summary = dict(
    castellatedPins=len(castellations),
    keepoutRectangles=len(exclusions),
    connected=len(islands) - len(open_nets),
    requested=len(groups),
    open=open_nets,
    unexpected=sorted(islands.keys() - {g["key"] for g in groups}),
    missing=sorted(missing),
    shapes=Counter(kinds),
    shorts=shorts,
    minimumClearancesMm=minima,
)
(directory / "physical.json").write_text(json.dumps(summary, indent=2))
print(
    "Physical connectivity",
    summary["connected"],
    "/",
    len(groups),
    "opens",
    len(open_nets),
    "shorts",
    len(shorts),
)
print(str(open_nets)[:240], str(shorts[:3])[:290])
assert not (open_nets or missing or shorts or summary["unexpected"])
