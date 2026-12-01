from pathlib import Path

root=Path("bus-solver/lib")
def edit(path, changes, geometric=False):
    p=root/path
    source=p.read_text()
    if geometric:
        module="./routed-copper-length" if "/" not in path else "../routed-copper-length"
        source='import { routedCopperLength, viaTravel } from "'+module+'"\n'+source
    for before,after in changes:
        if before not in source: raise ValueError((path,before))
        source=source.replace(before,after)
    if geometric:
        if source.count("viaTravel")==1: source=source.replace(", viaTravel","")
        if source.count("routedCopperLength")==1: source=source.replace("routedCopperLength, ","")
        if "length(" not in source:
            source=source.replace('import { length } from "../geometry"\n',"").replace('import { length } from "./geometry"\n',"").replace("distance, length }","distance }").replace("length, simplify }","simplify }")
    p.write_text(source)
edit("types.ts",[("  layerCount: number","  layerCount: number\n  copperLayerDepthsMm?: Record<string, number>")])
(root/"routed-copper-length.ts").write_text('''import { length } from "./geometry"
import type { SimpleRouteJson, Trace } from "./types"

/** Distance between the copper layer centerlines, in millimeters. */
export function viaTravel(input: SimpleRouteJson, from: string, to: string): number {
  if (!input.copperLayerDepthsMm || from === to) return 0
  const depths = input.copperLayerDepthsMm
  if (!Number.isFinite(depths[from]) || !Number.isFinite(depths[to]))
    throw new Error("Missing copper depth for the layer transition " + from + " to " + to)
  return Math.abs(depths[to] - depths[from])
}

export function routedCopperLength(input: SimpleRouteJson, route: Trace["route"]): number {
  let total = length(route)
  if (!input.copperLayerDepthsMm) return total
  for (const point of route)
    if (point.route_type === "via") total += viaTravel(input, point.from_layer, point.to_layer)
  return total
}
''')
edit("measure-signal-path.ts",[("for (const node of nodes.slice(1))","for (let i = 1; i < nodes.length; i++)"),("fromNode: nodes[0],\n            toNode: node,\n            lengthMm: 0","fromNode: nodes[i - 1],\n            toNode: nodes[i],\n            lengthMm: viaTravel(input, span[i - 1], span[i])")],True)
edit("route-lengths.ts",[("length(t.route)","routedCopperLength(input, t.route)"),("length(route.route)","routedCopperLength(input, route.route)")],True)
prefix="routed-bus-lengths/"
edit(prefix+"get-routed-length-windows.ts",[("length(trace.route)","routedCopperLength(input, trace.route)")],True)
edit(prefix+"routed-bus-copper.ts",[("length(trace.route)","routedCopperLength(this.input, trace.route)"),("length(candidate.route)","routedCopperLength(this.input, candidate.route)")],True)
edit(prefix+"fit-nominal-carrier.ts",[("length(seed.route)","routedCopperLength(copper.input, seed.route)"),("length(candidate.route)","routedCopperLength(copper.input, candidate.route)")],True)
edit(prefix+"shorten-routed-wire-span.ts",[("excess = length(route) - targetMm","excess = routedCopperLength(input, route) - targetMm")],True)
edit(prefix+"tune-routed-wire-span.ts",[("window.targetMm - length(trace.route)","window.targetMm - routedCopperLength(input, trace.route)")],True)
edit(prefix+"get-route-anchors.ts",[
("Point, Trace","Point, SimpleRouteJson, Trace"),("  lengthMm: number\n","  lengthMm: number\n  exitLengthMm?: number\n"),
("getRouteAnchors({\n  trace,","getRouteAnchors({\n  input,\n  trace,"),
("}: {\n  trace: Trace","}: {\n  input: SimpleRouteJson\n  trace: Trace"),
("const reachableLayers = ","const verticalMm = viaTravel(input, p.from_layer, p.to_layer)\n      const reachableLayers = "),
("layers: reachableLayers,","layers: reachableLayers,\n        exitLengthMm: cumulativeMm + verticalMm,"),
("      if (\n        copperIndex.some","      cumulativeMm += verticalMm\n      if (\n        copperIndex.some")],True)
edit(prefix+"length-search-grid.ts",[("const retained = getRouteAnchors({\n      trace,","const retained = getRouteAnchors({\n      input,\n      trace,")])
edit(prefix+"search-from-route-anchors.ts",[
("grid.lengthMm - anchor.lengthMm","grid.lengthMm - (anchor.exitLengthMm ?? anchor.lengthMm)"),
("retainedMm + distance(anchor.point, point) + vias * grid.viaCost","retainedMm + distance(anchor.point, point) + vias * grid.viaCost +\n            viaTravel(grid.params.input, fromStart ? anchor.entryLayer : anchor.exitLayer, layer)"),
("    const next = cost + grid.viaCost\n    for (let other = 0; other < grid.layers.length; other++) {","    for (let other = 0; other < grid.layers.length; other++) {\n      const next = cost + grid.viaCost + viaTravel(grid.params.input, grid.layers[z], grid.layers[other])")],True)
edit(prefix+"route-through-length-window.ts",[("start.costs[left] + end.costs[right] - vias * grid.viaCost","start.costs[left] + end.costs[right] - vias * grid.viaCost +\n          viaTravel(params.input, grid.layers[z], grid.layers[k])"),("Math.abs(length(route) - lengthMm)","Math.abs(routedCopperLength(params.input, route) - lengthMm)")],True)
