from pathlib import Path
p=Path("lib/fanout-solver.ts")
s=p.read_text()
s='import { VisitedFanoutPlans } from "./visited-fanout-plans"\n'+s
a="  private bestAttempt: AssignmentAttempt | null = null"
s=s.replace(a,a+"\n  private readonly visitedFanoutPlans = new VisitedFanoutPlans()")
a="    this.inProgressPlans = [...params.plans]"
s=s.replace(a,"    if (this.preparedBuses.every(bus => bus.connections.length === 1)) this.visitedFanoutPlans.add(params.plans)\n"+a)
a="""  private finishWithoutAnotherAssignment(): void {
    this.routeBestRemainingPlaneBuses()"""
b=a+"""
    if (this.bestAttempt && !this.hasCompleteBestAttempt() &&
        this.preparedBuses.every(bus => bus.connections.length === 1)) {
      this.visitedFanoutPlans.add(this.bestAttempt.plans)
      const plans = this.visitedFanoutPlans.select(this.preparedBuses, this.routingSrj,
        this.config.clearance, this.config.allowSameNetMerges)
      if (plans) {
        this.acceptPlaneBusRepair({ plans, failedBusIds: [] })
        if (this.hasCompleteBestAttempt()) {
          this.bestAttempt.summary.busLayerAssignments = Object.fromEntries(plans.map(p => [p.busId, p.targetLayer]))
        }
      }
    }"""
assert a in s
p.write_text(s.replace(a,b))
