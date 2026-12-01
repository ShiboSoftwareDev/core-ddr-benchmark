import {readFileSync,mkdirSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "@tscircuit/capacity-autorouter"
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
function orientedRoute(trace, candidates) {
  const endsMatch = (a, b) => a?.route_type === "wire" && b?.route_type === "wire" &&
    a.layer === b.layer && Math.hypot(a.x - b.x, a.y - b.y) < 1e-6
  const first = trace.route[0], last = trace.route.at(-1)
  for (const candidate of candidates) {
    if (candidate.connection_name !== trace.connection_name) continue
    if (endsMatch(first, candidate.route[0]) && endsMatch(last, candidate.route.at(-1))) return candidate.route
    if (endsMatch(first, candidate.route.at(-1)) && endsMatch(last, candidate.route[0])) {
      return [...candidate.route].reverse().map(p => p.route_type === "via" ? { ...p, from_layer: p.to_layer, to_layer: p.from_layer } : p)
    }
  }
}

const method=process.env.METHOD
if(method!=="matched-only"){
  const partial=method==="reroute-displaced", untouched=matched.filter(t=>!displaced.has(t.connection_name))
  const small=partial?{...srj,buses:[],connections:srj.connections.filter(c=>displaced.has(c.name)),traces:[...srj.traces,...untouched].map(t=>({...t,isFixed:true}))}:srj
  const p=new Pipeline(small)
  let last="",found
  while(!p.failed&&!p.solved){
    if(p.getCurrentPhase()!==last){last=p.getCurrentPhase();console.log("DDR_NATIVE_STAGE",last)}
    p.step()
    const router=p.lengthMatchingPostProcessingSolver?.routedBusMatcher?.solver
    if(router){found=router.getConstructorParams()[0].routedTraces;break}
  }
  if(!found && p.solved){
    const ids=new Set(small.traces.map(t=>t.pcb_trace_id))
    const result=p.getOutputSimpleRouteJson().traces
    const changed=result.filter(t=>ids.has(t.pcb_trace_id)&&JSON.stringify(t.route)!==JSON.stringify(small.traces.find(r=>r.pcb_trace_id===t.pcb_trace_id).route))
    console.log("RETAINED_GEOMETRY",changed.length,changed.map(c=>c.pcb_trace_id).slice(0,5))
    if(changed.length)throw Error("Fixed clean copper changed")
    found=result.filter(t=>!ids.has(t.pcb_trace_id))
  }
  console.log("DISPLACED_NATIVE",JSON.stringify({method,routes:found?.length,expected:displaced.size,solved:p.solved,error:p.error}))
  if(!found?.length)throw Error("No independent native routes for the displaced supply region")
  save("native-proposals",found)
  let linked=0
  problem.routedTraces=matched.map(t=>{if(!displaced.has(t.connection_name))return t;const route=orientedRoute(t,found);if(!route)return t;linked++;return {...t,route}})
  console.log("PHYSICAL_ENDS",linked)
}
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
