import type { SimpleRouteJson, Trace } from "../types"
import { RoutedBusCopper } from "./routed-bus-copper"

function sameTerminal(a: Trace["route"][number] | undefined, b: Trace["route"][number] | undefined) {
  return a?.route_type === "wire" && b?.route_type === "wire" && a.layer === b.layer &&
    Math.hypot(a.x - b.x, a.y - b.y) < 1e-6
}

function orientCandidate(trace: Trace, candidate: Trace): Trace | undefined {
  if (!trace.connection_name || candidate.connection_name !== trace.connection_name) return
  const first = trace.route[0]
  const last = trace.route.at(-1)
  if (sameTerminal(first, candidate.route[0]) && sameTerminal(last, candidate.route.at(-1))) {
    return { ...trace, route: candidate.route }
  }
  if (sameTerminal(first, candidate.route.at(-1)) && sameTerminal(last, candidate.route[0])) {
    return { ...trace, route: [...candidate.route].reverse().map(point =>
      point.route_type === "via" ? { ...point, from_layer: point.to_layer, to_layer: point.from_layer } : point) }
  }
}

export function selectLengthMatchedRoutes({
  input, routedTraces, matchedTraces, fixedConnectionNames,
}: {
  input: SimpleRouteJson
  routedTraces: Trace[]
  matchedTraces?: Trace[]
  fixedConnectionNames?: string[]
}): Trace[] {
  if (!matchedTraces?.length) return [...routedTraces]
  const fixed = [...(input.traces ?? []), ...routedTraces.filter(t => t.connection_name && fixedConnectionNames?.includes(t.connection_name))]
  const copper = new RoutedBusCopper(input, fixed)
  return routedTraces.map(trace => {
    if (!trace.connection_name || fixedConnectionNames?.includes(trace.connection_name)) return trace
    for (const proposal of matchedTraces) {
      const candidate = orientCandidate(trace, proposal)
      if (candidate && copper.clearsBoard(candidate) && !copper.isSelfShort(candidate) &&
          !copper.hasConflict(candidate, fixed)) return candidate
    }
    return trace
  })
}
