import {readFileSync,mkdirSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {RoutedBusLengthSolver} from "../bus-solver/lib/routed-bus-lengths/routed-bus-length-solver"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import {getRoutedLengthWindows} from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import {busLengthReports} from "../bus-solver/lib/route-lengths"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const save=(p,v)=>writeFileSync("measured/"+p+".json.gz",gzipSync(JSON.stringify(v)))
mkdirSync("measured",{recursive:true})
const srj=read("plane-options/supply-and-ddr.json.gz")
const matched=read("plane-options/controller-matched.json.gz")
const displaced=new Set(read("plane-options/displaced.json.gz"))
const [problem]=read("capture/length-matcher-input.json.gz")
const fixed=srj.traces.map(t=>({...t,route:t.route.map(p=>p.route_type==="via"?{...p,layers:["top","inner1","inner2","bottom"]}:p)}))
problem.input={...problem.input,traces:fixed}
problem.routedTraces=matched
save("matcher-input",problem)
const copper=new RoutedBusCopper(problem.input,fixed)
const windows=getRoutedLengthWindows(problem.input,problem.routedTraces)
const status=ts=>windows.map(w=>{const t=ts.find(t=>t.pcb_trace_id===w.trace.pcb_trace_id);return {name:w.connection.name,ok:copper.isValidCarrier(w,t)&&!copper.hasConflict(t,[...fixed,...ts.filter(o=>o!==t)]),fixed:copper.hasConflict(t,fixed)}})
console.log("BEFORE_COPPER",JSON.stringify(status(problem.routedTraces).filter(x=>!x.ok)))
const solver=new RoutedBusLengthSolver(problem),started=performance.now()
while(!solver.failed&&!solver.solved){solver.step();if(solver.iterations%20===0)console.log("MATCH_STAGE",solver.iterations,Math.round((performance.now()-started)/1000))}
const traces=solver.solved?solver.getOutput().traces:solver.routes
const reports=busLengthReports(problem.input,traces)
const good=reports.filter(r=>r.aboveMinimumLength&&r.withinLengthLimit&&(r.toleranceMm===null||r.matched)).length
console.log("SCORED_RAM_AND_DDR",JSON.stringify({solved:solver.solved,signals:windows.length,failing:status(traces).filter(x=>!x.ok),buses:good,total:reports.length,error:solver.error}))
save("traces",traces)
writeFileSync("measured/report.json",JSON.stringify({solved:solver.solved,good}))

const invalid=traces.flatMap(t=>copper.conflicts(t,[...fixed,...traces.filter(o=>o!==t)]).map(other=>[t.pcb_trace_id,other.pcb_trace_id]))
console.log("COMPLETE_OTHER_NET_COPPER",JSON.stringify(invalid))
if(invalid.length || !solver.solved || good!==18)throw Error("Incomplete physical routing")
