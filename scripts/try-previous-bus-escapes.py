from pathlib import Path
p=Path("lib/fanout-solver.ts")
s=p.read_text()
s='import { selectCachedBusEscapes } from "./select-cached-bus-escapes"\n'+s
a=s.index("  private acceptPlaneBusRepair")
b=s.index("  private finishWithoutAnotherAssignment",a)
s=s[:a]+Path("../scripts/accept-fanout-routing-repair.txt").read_text()+s[b:]
s=s.replace("this.acceptPlaneBusRepair(","this.acceptRoutingRepair(")
anchor="  private finishWithoutAnotherAssignment(): void {\n    this.routeBestRemainingPlaneBuses()"
new=anchor+"""
    if (this.bestAttempt && !this.hasCompleteBestAttempt()) {
      const plans = selectCachedBusEscapes({
        buses: this.preparedBuses,
        prefixes: this.routingPrefixCache.values(),
        srj: this.routingSrj,
        clearance: this.config.clearance,
        allowSameNetMerges: this.config.allowSameNetMerges,
        maximumSearchStates: this.config.maxLayerCombinations,
      })
      if (plans) this.acceptRoutingRepair({
        plans,
        failedBusIds: [],
        busLayerAssignments: Object.fromEntries(plans.map(plan => [plan.busId, plan.targetLayer])),
      })
    }"""
assert s.count(anchor)==1
p.write_text(s.replace(anchor,new))
