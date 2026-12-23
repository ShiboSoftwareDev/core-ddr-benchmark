"""Measure reference coverage of routed memory conductors in board millimetres."""

import gzip
import json
import sys
from collections import defaultdict
from itertools import groupby
from pathlib import Path

from shapely import LineString, Point, Polygon, STRtree, get_parts, union_all


def xy(point):
    return point["x"], point["y"]


def ring(shape):
    return [xy(vertex) for vertex in shape["vertices"]]


def adjacent_ground(elements, layers, ground_ids):
    pours = defaultdict(list)
    for part in elements:
        if part["type"] != "pcb_copper_pour" or part.get("source_net_id") not in ground_ids:
            continue
        shape = part["brep_shape"]
        holes = [ring(hole) for hole in shape["inner_rings"]]
        pours[part["layer"]].append(Polygon(ring(shape["outer_ring"]), holes))

    coverage = {}
    for i, layer in enumerate(layers):
        neighbours = layers[max(0, i - 1):i] + layers[i + 1:i + 2]
        copper = [polygon for name in neighbours for polygon in pours.get(name, [])]
        if copper:
            coverage[layer] = union_all(copper)
    return coverage


def uncovered_runs(route, coverage):
    """Separate via-adjacent gaps from interior gaps, retaining both lengths."""
    vias = {xy(p) for p in route if p["route_type"] == "via"}
    for layer, points in groupby(route, lambda p: p.get("layer")):
        if layer is None:
            continue
        coords = list(map(xy, points))
        if len(coords) < 2:
            continue
        wire = LineString(coords)
        if layer not in coverage:
            yield layer, "noAdjacentGround", wire.length
            continue
        for gap in get_parts(wire.difference(coverage[layer])):
            if gap.length == 0:
                continue
            # A void meeting a barrel can include more than its own antipad.
            # Report its whole length instead of assuming an allowed radius.
            touches_via = gap.coords[0] in vias or gap.coords[-1] in vias
            kind = "viaAdjacent" if touches_via else "otherVoid"
            yield layer, kind, gap.length


def audit(directory):
    elements = json.loads((directory / "circuit.json").read_text())
    with gzip.open(directory / "memory.json.gz") as file:
        source = json.load(file)
    layers = ["top"] + [f"inner{i}" for i in range(1, source["layerCount"] - 1)] + ["bottom"]
    grounds = {
        e["source_net_id"]: e["subcircuit_connectivity_map_key"]
        for e in elements if e["type"] == "source_net" and e.get("is_ground")
    }
    coverage = adjacent_ground(elements, layers, grounds)
    ground_keys = set(grounds.values())
    ground_vias = STRtree([
        Point(xy(e)) for e in elements
        if e["type"] == "pcb_via" and e.get("subcircuit_connectivity_map_key") in ground_keys
    ])
    names = {connection["name"] for connection in source["connections"]}
    results = []
    for trace in elements:
        if trace["type"] != "pcb_trace" or trace.get("connection_name") not in names:
            continue
        route = trace["route"]
        distances = []
        for via in route:
            if via["route_type"] != "via" or not len(ground_vias):
                continue
            point = Point(xy(via))
            nearest = ground_vias.geometries[ground_vias.nearest(point)]
            distances.append(point.distance(nearest))
        runs = [
            {"layer": layer, "kind": kind, "lengthMm": length}
            for layer, kind, length in uncovered_runs(route, coverage)
        ]
        results.append({
            "name": trace["connection_name"],
            "nearestGroundViaMm": distances,
            "uncovered": runs,
        })
    return results


if __name__ == "__main__":
    directory = Path(sys.argv[1])
    results = audit(directory)
    (directory / "return-paths.json").write_text(json.dumps(results, indent=2))
    for kind in ["noAdjacentGround", "viaAdjacent", "otherVoid"]:
        lengths = [
            sum(run["lengthMm"] for run in path["uncovered"] if run["kind"] == kind)
            for path in results
        ]
        print(kind, sum(length > 0 for length in lengths), "paths,", round(sum(lengths), 3), "mm")
