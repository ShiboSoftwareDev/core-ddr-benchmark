import { readFileSync, mkdirSync, writeFileSync } from "node:fs"
import { gunzipSync, gzipSync } from "node:zlib"
import { RoutedBusLengthSolver } from "../bus-solver/lib/routed-bus-lengths/routed-bus-length-solver"
import { getRoutedLengthWindows } from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import { RoutedBusCopper } from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import { busLengthReports } from "../bus-solver/lib/route-lengths"
const [problem]=JSON.parse(gunzipSync(readFileSync("captured/length-matcher-input.json.gz")).toString())
const read=file=>JSON.parse(gunzipSync(readFileSync(file)).toString())
const confirmed=read("ddr/matched-traces.json.gz")
const rails=read("fanouts/phase-4-input.json.gz")
const layout=read("circuits/icepi-sbc.json.gz")
const cpu=layout.parts.find(p=>p.name==="U1")
const nets=new Map(layout.nets.flatMap(n=>n.pins.filter(p=>p.startsWith(".U1 ")).map(p=>[p.split(".").at(-1),n.name])))
const power=n=>n.startsWith("+")||n.endsWith("GND")
const pins=cpu.pads.filter(p=>nets.has(p.pin)).map(p=>({...p,x:p.x+cpu.x,y:p.y+cpu.y,net:nets.get(p.pin)}))
const ddr=pins.filter(p=>p.net.startsWith("/DDR3/")),others=pins.filter(p=>!p.net.startsWith("/DDR3/")&&!power(p.net))
const near=(p,group)=>Math.min(...group.map(q=>Math.hypot(q.x-p.x,q.y-p.y)))
const bank=pins.filter(p=>power(p.net)&&near(p,ddr)<=near(p,others)+1e-8)
const fixed=rails.traces.filter(t=>process.env.ESCAPES==="all"||[t.route[0],t.route.at(-1)].some(p=>p?.route_type==="wire"&&near(p,bank)<1e-6)).map(t=>({...t,route:t.route.map(p=>p.route_type==="via"?{...p,layers:["top","inner1","inner2","bottom"]}:p)}))
if(!fixed.length)throw Error("No physical supply routes matched")
problem.input={...problem.input,traces:[...(problem.input.traces??[]),...fixed]}
problem.routedTraces=confirmed
const before=new RoutedBusCopper(problem.input,fixed)
const contacts=confirmed.flatMap(t=>{const conflicts=before.conflicts(t,fixed);return conflicts.length?[{owner:t.connection_name,trace:t.pcb_trace_id,railCounts:conflicts.length}]:[]})
console.log("POWER_CONFLICTS",JSON.stringify({fixed:fixed.length,ddr:confirmed.length,contacts}))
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
const result={variant:process.env.ESCAPES,solved:solver.solved,failed:solver.failed,error:solver.error,failing,goodBuses:ok,buses:reports.length,signals:windows.length,ms:Math.round(performance.now()-t)}
console.log("MINIMALITY",JSON.stringify(result))
mkdirSync("candidate",{recursive:true})
writeFileSync("candidate/matched-traces.json.gz",gzipSync(JSON.stringify(traces)))
writeFileSync("candidate/report.json",JSON.stringify(result))
