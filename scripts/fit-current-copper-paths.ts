import {gzipSync, gunzipSync} from "node:zlib"
import {readFileSync, writeFileSync, mkdirSync} from "node:fs"
import {RoutedBusLengthSolver} from "../bus-solver/lib/routed-bus-lengths/routed-bus-length-solver"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import {getRoutedLengthWindows} from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import {busLengthReports} from "../bus-solver/lib/route-lengths"
import {routedCopperLength} from "../bus-solver/lib/routed-copper-length"
const read = (path) => JSON.parse(gunzipSync(readFileSync(path)).toString())
const save = (path,value) => writeFileSync(path,gzipSync(JSON.stringify(value)))
const stage=read("fresh/phase-2-input.json.gz"), generated=read("fresh/phase-2-output.json.gz").traces
const physical=JSON.parse(readFileSync("layer-depths.json","utf8"))
const circuit=read("fresh/circuit.json.gz")
console.log("ORIGINAL_AND_TSX_STACKUPS",JSON.stringify({physical,fromTsx:circuit.find(e=>e.type==="pcb_stackup")}))
const buses=stage.buses.filter(b=>b.termination?.type!=="plane").map(b=>({...b,referenceConnectionNames:b.lengthMatchToConnectionNames??b.referenceConnectionNames}))
const names=new Set(buses.flatMap(b=>[...b.connectionNames,...b.referenceConnectionNames??[]]))
const existing=process.env.CARRIERS==="outer-layers"?generated:read("previous/output.json.gz").traces
const routes=existing.filter(t=>names.has(t.connection_name))
const locked=generated.filter(t=>!names.has(t.connection_name))
const input={...stage,buses,connections:stage.connections.filter(c=>names.has(c.name)),traces:locked,copperLayerDepthsMm:physical}
if(routes.length!==52||locked.length!==29)throw Error("The captured DDR handoff is inconsistent")
mkdirSync("height",{recursive:true})
if(process.env.CARRIERS==="outer-layers"){
  input.buses=input.buses.map(b=>({...b,allowedLayers:stage.buses.find(x=>x.busId===b.busId)?.allowedLayers?.filter(l=>l==="top"||l==="bottom")??["top","bottom"]}))
}
const windows=getRoutedLengthWindows(input,routes)
const copper=new RoutedBusCopper(input,locked)
const solver=new RoutedBusLengthSolver({input,routedTraces:routes})
const score=(traces)=>{const byId=new Map(traces.map(t=>[t.pcb_trace_id,t]));return windows.flatMap(w=>{
  const t=byId.get(w.trace.pcb_trace_id), length=routedCopperLength(input,t.route)
  return copper.isValidCarrier(w,t)&&!copper.hasConflict(t,[...locked,...traces.filter(o=>o!==t)])?[]:[{name:w.connection.name,length,min:w.minMm,max:w.maxMm,viaCount:t.route.filter(p=>p.route_type==="via").length}]
})}
const snapshot=()=>{const ts=solver.solved?solver.getOutput().traces:solver.routes;const bad=score(ts),reports=busLengthReports(input,ts)
console.log("HEIGHT_AWARE_REPLAN",JSON.stringify({step:solver.iterations,solved:solver.solved,failed:solver.failed,remaining:bad.length,passing:reports.filter(r=>r.aboveMinimumLength&&r.withinLengthLimit&&(r.toleranceMm===null||r.matched)).length,errors:bad.slice(0,8),error:solver.error}))
save("height/input.json.gz",input);save("height/output.json.gz",{traces:[...locked,...ts]});writeFileSync("height/result.json",JSON.stringify({remaining:bad,solved:solver.solved,reports},null,2))}
snapshot()
while(!solver.solved&&!solver.failed){try{solver.step()}catch(error){console.log("REPLAN_EXCEPTION",String(error));break}if(solver.iterations%25===0)snapshot()}
snapshot()
save("fresh/phase-1-input.json.gz",input)
save("fresh/phase-1-output.json.gz",read("height/output.json.gz"))
