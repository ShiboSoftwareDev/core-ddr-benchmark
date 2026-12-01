import { RoutedBusCopper } from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import type { RoutedLengthWindow } from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import type { Trace } from "../bus-solver/lib/types"

type Carrier = { window: RoutedLengthWindow; trace: Trace }
type Candidate = { trace: Trace; blockers: Trace[] }
type CarrierGroup = { window: RoutedLengthWindow; starting: Trace[]; held: Carrier[]; fixed: Trace[]; copper: RoutedBusCopper }

function clearInWindow(candidate: Trace, {window, copper}: Pick<CarrierGroup,"window"|"copper">) {
  return copper.meetsWindow(window,candidate) && copper.clearsBoard(candidate) && !copper.isSelfShort(candidate)
}

function* findCarriers({window,starting,copper,obstacles}: {window:RoutedLengthWindow;starting:Trace[];copper:RoutedBusCopper;obstacles:Trace[]}) {
  for (const seed of new Set(starting)) {
    if (clearInWindow(seed,{window,copper}) && !copper.hasConflict(seed,obstacles)) yield seed
    for (const refine of [false,true]) {
      const proposal = copper.plan(window,{trace:seed,obstacles,refine})
      if (!proposal) continue
      const nominal = copper.prepareNominal(proposal)
      if (clearInWindow(nominal,{window,copper}) && !copper.hasConflict(nominal,obstacles)) yield nominal
    }
  }
}

function restoreDisplacedCarriers(candidate: Candidate, group: CarrierGroup) {
  const {copper,fixed,held} = group
  const affected = new Set(candidate.blockers)
  const obstacles = [...fixed,candidate.trace,...held.map(({trace})=>trace).filter((trace)=> !affected.has(trace))]
  const changed = [candidate.trace]
  for (const {window,trace} of held.filter((carrier)=>affected.has(carrier.trace))) {
    const next = findCarriers({window,starting:[trace,window.trace],copper,obstacles}).next().value
    if (!next) return
    changed.push(next)
    obstacles.push(next)
  }
  return changed
}

export function replanCarrierGroup(group: CarrierGroup): Trace[] | undefined {
  const {window,copper,fixed,held,starting} = group
  const incumbents = held.map(({trace})=>trace)
  const direct = findCarriers({window,copper,starting,obstacles:[...fixed,...incumbents]}).next().value
  if (direct) return [direct]
  const candidates: Candidate[] = []
  const geometry = new Set<string>()
  function record(trace: Trace) {
    const key = JSON.stringify(trace.route)
    if (geometry.has(key)) return
    geometry.add(key)
    candidates.push({trace,blockers:copper.conflicts(trace,incumbents)})
  }
  for (const trace of findCarriers({window,copper,starting,obstacles:fixed})) record(trace)
  const triedConstraints = new Set<string>()
  const triedCandidates = new Set<Trace>()
  for (let attempt=0; attempt<75; attempt++) {
    candidates.sort((a,b)=>a.blockers.length-b.blockers.length)
    for (const candidate of candidates) {
      if (candidate.blockers.length>2 || triedCandidates.has(candidate.trace)) continue
      triedCandidates.add(candidate.trace)
      const restored=restoreDisplacedCarriers(candidate,group)
      if (restored) return restored
    }
    let progressed=false
    for (const candidate of candidates.slice()) {
      const blockedIds=candidate.blockers.map((trace)=>trace.pcb_trace_id).sort().join(",")
      for (const preserve of candidate.blockers) {
        const constraint=blockedIds+"|"+preserve.pcb_trace_id
        if (triedConstraints.has(constraint)) continue
        triedConstraints.add(constraint)
        const released=new Set(candidate.blockers.filter((trace)=>trace!==preserve))
        const obstacles=[...fixed,...incumbents.filter((trace)=>!released.has(trace))]
        for (const trace of findCarriers({window,copper,starting:[candidate.trace,...starting],obstacles})) record(trace)
        progressed=true
        break
      }
      if (progressed) break
    }
    if (!progressed) break
  }
}
