from pathlib import Path
p=Path("core/lib/utils/autorouting/FanoutAutorouter.ts")
s=p.read_text()
s='import { routePlaneAndTimingBuses } from "./route-plane-and-timing-buses.js"\n'+s
idx=s.index('    const commonOptions: FanoutSolverOptions')
s=s[:idx]+'''    const hasTiming = this.input.buses?.some(b => b.minLength !== undefined || b.maxLength !== undefined)
    const fanoutBuses = hasTiming ? this.input.buses?.filter(b=>b.termination?.type === "plane") : this.input.buses
'''+s[idx:]
s=s.replace('buses: getFanoutSolverBuses(\n        this.input.buses,','buses: getFanoutSolverBuses(\n        fanoutBuses,',1)
anchor='    const fanoutSolverOptions = this.getFanoutSolverOptions()'
assert s.count(anchor)==1
s=s.replace(anchor,anchor+'''
    if (this.input.buses?.some(b=>b.termination?.type==="plane") &&
        this.input.buses?.some(b=>b.minLength!==undefined||b.maxLength!==undefined)) {
      return routePlaneAndTimingBuses(this.input, fanoutSolverOptions)
    }''')
p.write_text(s)
