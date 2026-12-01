import { readFileSync, mkdirSync, writeFileSync } from "node:fs"
import { gunzipSync, gzipSync } from "node:zlib"
import { RoutedBusLengthSolver } from "../bus-solver/lib/routed-bus-lengths/routed-bus-length-solver"
import { getRoutedLengthWindows } from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import { RoutedBusCopper } from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import { busLengthReports } from "../bus-solver/lib/route-lengths"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const [problem]=read("captured/length-matcher-input.json.gz")
const p=read("rails/phase-"+(process.env.VARIANT==="controller-supply"?2:3)+"-input.json.gz")
const fixed=p.traces.map(t=>({...t,route:t.route.map(p=>p.route_type==="via"?{...p,layers:["top","inner1","inner2","bottom"]}:p)}))
problem.input={...problem.input,traces:[...(problem.input.traces??[]),...fixed]}
problem.routedTraces=read("ddr/matched-traces.json.gz")
const original=new RoutedBusCopper(problem.input,fixed)
console.log("POWER_CONTACTS",JSON.stringify({fixed:fixed.length,contacts:problem.routedTraces.flatMap(t=>original.hasConflict(t,fixed)?[t.connection_name]:[])}))

const t=performance.now()
const solver=new RoutedBusLengthSolver(problem)
try { solver.solve() } catch(e) { console.log("SOLVER_FAILURE",String(e)) }
const traces=solver.solved? solver.getOutput().traces : Reflect.get(solver,"routes")
const {input}=problem
const windows=getRoutedLengthWindows(input,problem.routedTraces)
const mutable = new Set(windows.filter(w=>!problem.fixedConnectionNames?.includes(w.connection.name)).map(w=>w.trace.pcb_trace_id))
const copper=new RoutedBusCopper(input,[...(input.traces??[]),...traces.filter(t=>!mutable.has(t.pcb_trace_id))])
const failing=windows.filter(w=>{
  const trace=traces.find(t=>t.pcb_trace_id===w.trace.pcb_trace_id)
  return !copper.isValidCarrier(w,trace) || copper.hasConflict(trace,[...(input.traces??[]),...traces.filter(t=>t!==trace)])
}).map(w=>w.connection.name)
const reports=busLengthReports(input,traces)
const ok=reports.filter(r=>r.withinLengthLimit&&r.aboveMinimumLength&&(r.toleranceMm===null||r.matched)).length
const result={variant:process.env.VARIANT,solved:solver.solved,failed:solver.failed,error:solver.error,failing,goodBuses:ok,buses:reports.length,signals:windows.length,ms:Math.round(performance.now()-t)}
console.log("MINIMALITY",JSON.stringify(result))
mkdirSync("candidate",{recursive:true})
writeFileSync("candidate/matched-traces.json.gz",gzipSync(JSON.stringify(traces)))
writeFileSync("candidate/report.json",JSON.stringify(result))
