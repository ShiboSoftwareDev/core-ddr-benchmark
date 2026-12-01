import type { SimpleRouteJson } from "@tscircuit/capacity-autorouter"
import { planIsClearOfPlans } from "./route-bus/plan-mutual-clearance"
import { selectCompatibleCandidates } from "./select-compatible-candidates"
import type { FanoutRoutePlan, PreparedBus } from "./types"

export class VisitedFanoutPlans {
  private seen = new WeakSet<FanoutRoutePlan>()
  private plansByBus = new Map<string, Map<string, FanoutRoutePlan>>()

  add(plans: readonly FanoutRoutePlan[]) {
    for (const plan of plans) {
      if (this.seen.has(plan)) continue
      this.seen.add(plan)
      let candidates = this.plansByBus.get(plan.busId)
      if (!candidates) this.plansByBus.set(plan.busId, candidates = new Map())
      const geometry = JSON.stringify([plan.trace.route, plan.planeEndpointTrace?.route])
      if (!candidates.has(geometry)) candidates.set(geometry, plan)
    }
  }

  select(buses: PreparedBus[], srj: SimpleRouteJson, clearance: number, allowSameNetMerges: boolean) {
    const candidateSets = buses.map(bus => [...(this.plansByBus.get(bus.busId)?.values() ?? [])])
    if (candidateSets.some(candidates => candidates.length === 0)) return null
    const segmentIndexes = new WeakMap()
    return selectCompatibleCandidates({
      candidateSets,
      areCompatible: (plan, other) => planIsClearOfPlans({
        plan, otherPlans: [other], srj, clearance, allowSameNetMerges, allowSameNetPlaneMerges: true, segmentIndexes,
      }),
      maximumSearchStates: 25_000,
    }).selection
  }
}
