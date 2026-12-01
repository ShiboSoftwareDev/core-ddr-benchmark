import { readFileSync, mkdirSync, writeFileSync } from "node:fs"
import { gunzipSync, gzipSync } from "node:zlib"
import { RoutedBusLengthSolver } from "../bus-solver/lib/routed-bus-lengths/routed-bus-length-solver"
import { getRoutedLengthWindows } from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import { RoutedBusCopper } from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import { busLengthReports } from "../bus-solver/lib/route-lengths"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const [problem]=read("captured/length-matcher-input.json.gz")
const separate=read("ddr/matched-traces.json.gz"), byId=new Map(separate.map(t=>[t.pcb_trace_id,t]))
const before=[...problem.routedTraces],windows0=getRoutedLengthWindows(problem.input,before)
const affected=new Set(windows0.map(w=>w.trace.pcb_trace_id))
const fixed=[...(problem.input.traces??[]),...before.filter(t=>!affected.has(t.pcb_trace_id))]
const cc=new RoutedBusCopper(problem.input,fixed)
const mismatched=before.filter(t=>{const o=byId.get(t.pcb_trace_id);return !o||[0,-1].some(i=>{const a=o.route.at(i),b=t.route.at(i);return a.layer!==b.layer||Math.hypot(a.x-b.x,a.y-b.y)>1e-6})})
if(mismatched.length)throw Error("Generated route identities differ "+mismatched.map(t=>t.pcb_trace_id))
const independent=before.map(t=>({...t,route:byId.get(t.pcb_trace_id).route}))
function metrics(ts){return windows0.map(w=>{const t=ts.find(t=>t.pcb_trace_id===w.trace.pcb_trace_id);return {name:w.connection.name,window:cc.meetsWindow(w,t),board:cc.clearsBoard(t),short:cc.isSelfShort(t),fixed:cc.conflicts(t,fixed).length,peer:cc.conflicts(t,ts.filter(o=>o!==t)).length}})}
const n=metrics(before),a=metrics(independent)
const score=r=>Number(!r.window)+Number(!r.board)+Number(r.short)+r.fixed+r.peer
const chosen=new Set(n.filter((r,i)=>r.fixed<a[i].fixed || (a[i].fixed>0&&score(r)<score(a[i]))).map(r=>r.name))
if(process.env.PREFERENCE==="combined")problem.routedTraces=independent.map((t,i)=>chosen.has(t.connection_name)?before[i]:t)
const ch=metrics(problem.routedTraces)
const summarize=a=>({clean:a.filter(r=>score(r)===0).length,windows:a.filter(r=>r.window).length,board:a.filter(r=>!r.board).length,short:a.filter(r=>r.short).length,touchFixed:a.filter(r=>r.fixed>0).map(r=>r.name),peer:a.filter(r=>r.peer>0).length})
const startSummary={native:summarize(n),independent:summarize(a),chosen:[...chosen],accepted:summarize(ch)}
console.log("INITIAL_PLANNERS",JSON.stringify(startSummary))
mkdirSync("candidate",{recursive:true});writeFileSync("candidate/initial.json",JSON.stringify(startSummary))
if(process.argv.includes("--score"))process.exit(0)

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
