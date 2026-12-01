import { readFileSync, writeFileSync } from "node:fs"
import { gunzipSync, gzipSync } from "node:zlib"
import { RoutedBusLengthSolver } from "../bus-solver/lib/routed-bus-lengths/routed-bus-length-solver"
import { RoutedBusCopper } from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import { getRoutedLengthWindows } from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import { measureSignalPath } from "../bus-solver/lib/measure-signal-path"
import { busLengthReports } from "../bus-solver/lib/route-lengths"
import type { Trace } from "../bus-solver/lib/types"

function readCapture(filename: string) {
  return JSON.parse(gunzipSync(readFileSync(`captured/${filename}.json.gz`)).toString())
}

import { replanCarrierGroup } from "./replan-icepi-carrier-group"
import { icePiDdrSource } from "../circuits/icepi-sbc-source"
function readGeometry(path: string) {
  return JSON.parse(gunzipSync(readFileSync(path)).toString())
}
const [problem]: ConstructorParameters<typeof RoutedBusLengthSolver> = readCapture("length-matcher-input")
const {input} = problem
const variant=process.argv[2]
const names = new Map(readCapture("circuit").filter((part: {type:string})=>part.type==="source_net").map((net:{source_net_id:string;name:string})=>[net.source_net_id,icePiDdrSource.traces.find((t)=>t.name===net.name)?.nativeNet??net.name]))
const originalWindowCheck=RoutedBusCopper.prototype.meetsWindow
RoutedBusCopper.prototype.meetsWindow=function(window,trace) {
  return originalWindowCheck.call(this,window,trace) && this.clearsBoard(trace) && !this.isSelfShort(trace)
}
const previous: Trace[] = readGeometry("physical/matched-traces.json.gz")
const audit = JSON.parse(readFileSync("physical/length-audit.json","utf8"))
const pending = new Set<string>(audit.summary.failing.map((r:{connection:string})=>r.connection))
const accepted = new Map(previous.map((trace)=>[trace.pcb_trace_id,trace]))
if (variant==="combine") {
  const options = readGeometry("options/carrier-options-0/carrier-candidates.json.gz")
  const a3 = options.find((p:{blockers:string[]})=>p.blockers.length===0).trace
  const changes: Trace[]=[a3, ...readGeometry("regional/regional-options-1/regional-replacements.json.gz"),...readGeometry("regional/regional-options-2/regional-replacements.json.gz")]
  for (const trace of changes) accepted.set(trace.pcb_trace_id,trace)
} else {
  const all=getRoutedLengthWindows(input,problem.routedTraces)
  const mutable=all.filter((w)=>!problem.fixedConnectionNames?.includes(w.connection.name))
  const ids=new Set(mutable.map((w)=>w.trace.pcb_trace_id))
  const fixed=[...(input.traces??[]),...previous.filter((t)=>!ids.has(t.pcb_trace_id))]
  const copper=new RoutedBusCopper(input,fixed)
  const held=mutable.filter((w)=>!pending.has(w.connection.name)).map((window)=>({window,trace:accepted.get(window.trace.pcb_trace_id)!}))
  const cases=mutable.filter((w)=>pending.has(w.connection.name))
  if (variant==="reverse") cases.reverse()
  for (const w of cases) {
    const prior=accepted.get(w.trace.pcb_trace_id)!
    const changed=replanCarrierGroup({window:w,copper,held,fixed,starting:[prior,w.trace]})
    console.log("REPLANNED",JSON.stringify({connection:w.connection.name,routes:changed?.map(t=>t.pcb_trace_id)??[]}))
    if (!changed) continue
    for (const t of changed) {
      accepted.set(t.pcb_trace_id,t)
      const carrier=held.find((c)=>c.trace.pcb_trace_id===t.pcb_trace_id)
      if(carrier) carrier.trace=t
      else held.push({window:w,trace:t})
    }
  }
}
const traces=previous.map((t)=>accepted.get(t.pcb_trace_id)!)
const windows = getRoutedLengthWindows(input, problem.routedTraces)
const mutableIds = new Set(windows.filter((window) =>
  !problem.fixedConnectionNames?.includes(window.connection.name)).map((window) => window.trace.pcb_trace_id))
const fixed = [...(input.traces ?? []), ...traces.filter((trace) => !mutableIds.has(trace.pcb_trace_id))]
const copper = new RoutedBusCopper(input, fixed)
const rows = windows.map((window) => {
  const trace = traces.find((trace) => trace.pcb_trace_id === window.trace.pcb_trace_id)!
  const others = [...(input.traces ?? []), ...traces.filter((other) => other !== trace)]
  const measuredMm = measureSignalPath({ input, traces: [trace, ...fixed.filter((other) => other.connection_name === trace.connection_name && other !== trace)], connectionName: window.connection.name, from: window.from, to: window.to })
  return {
    net: names.get(window.connection.name), connection: window.connection.name,
    initialMm: window.initialMm, minMm: window.minMm, maxMm: window.maxMm, measuredMm,
    inWindow: originalWindowCheck.call(copper, window, trace),
    clearsBoard: copper.clearsBoard(trace), selfShort: copper.isSelfShort(trace),
    blockers: copper.conflicts(trace, others).map((other) => other.pcb_trace_id),
  }
})
const failed = rows.filter((r) => !r.inWindow || !r.clearsBoard || r.selfShort || r.blockers.length)
const reports = busLengthReports(input, traces)
const summary = {
  variant,  checkedSignals: rows.length,
  allChecksPassed: rows.length - failed.length, failing: failed,
  passingBuses: reports.filter((r) => r.aboveMinimumLength && r.withinLengthLimit && (r.toleranceMm === null || r.matched)).length,
  checkedBuses: reports.length,
}
console.log("ROUTED_LENGTH_AUDIT", JSON.stringify(summary))
writeFileSync("length-audit.json", JSON.stringify({ summary, rows, reports }, null, 2))
writeFileSync("matched-traces.json.gz", gzipSync(JSON.stringify(traces)))
