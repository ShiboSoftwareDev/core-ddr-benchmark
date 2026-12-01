import type { SimpleRouteJson } from "@tscircuit/capacity-autorouter"
import { planIsClearOfPlans } from "./route-bus/plan-mutual-clearance"
import type { RouteSegmentSpatialIndex } from "./route-segment-spatial-index"
import { selectCompatibleCandidates } from "./select-compatible-candidates"
import type { FanoutRoutePlan, PreparedBus } from "./types"

/** Reuse complete bus escapes from earlier assignments after the ordinary
 * search is exhausted. Each bus stays on one layer and keeps its member order. */
export function selectCachedBusEscapes({
  buses, prefixes, srj, clearance, allowSameNetMerges, maximumSearchStates,
}: {
  buses: readonly PreparedBus[]
  prefixes: Iterable<{ plans: readonly FanoutRoutePlan[] }>
  srj: SimpleRouteJson
  clearance: number
  allowSameNetMerges: boolean
  maximumSearchStates: number
}): FanoutRoutePlan[] | null {
  const candidatesByBus = new Map(buses.map(bus => [bus.busId, new Map<string, FanoutRoutePlan[]>()]))
  const widthByBus = new Map(buses.map(bus => [bus.busId, bus.connections.length]))
  const seen = new Set<FanoutRoutePlan>()
  for (const { plans } of prefixes) {
    // A prefix adds the latest bus to an earlier, already cached assignment.
    const last = plans.at(-1)
    if (!last || seen.has(last)) continue
    seen.add(last)
    const width = widthByBus.get(last.busId)!
    const group = plans.slice(-width)
    if (group.length !== width || group.some(plan => plan.busId !== last.busId)) continue
    const key = JSON.stringify(group.map(plan => [plan.trace.route, plan.planeEndpointTrace?.route]))
    candidatesByBus.get(last.busId)!.set(key, group)
  }
  const candidateSets = Array.from(candidatesByBus.values(), candidates => [...candidates.values()])
  if (candidateSets.some(candidates => candidates.length === 0)) return null
  const segmentIndexes = new WeakMap<FanoutRoutePlan, RouteSegmentSpatialIndex>()
  const { selection } = selectCompatibleCandidates({
    candidateSets,
    areCompatible: (group, otherPlans) => group.every(plan => planIsClearOfPlans({
      plan, otherPlans, srj, clearance, allowSameNetMerges, allowSameNetPlaneMerges: true, segmentIndexes,
    })),
    maximumSearchStates,
  })
  return selection?.flat() ?? null
}
