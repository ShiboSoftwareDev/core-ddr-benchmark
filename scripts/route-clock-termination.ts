import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "@tscircuit/capacity-autorouter"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import {getRoutedLengthWindows} from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import {busLengthReports} from "../bus-solver/lib/route-lengths"
import {length} from "../bus-solver/lib/geometry"
const read=p=>JSON.parse(gunzipSync(readFileSync("matched/"+p+".json.gz")).toString())
const problem=read("matcher-input"),traces=read("traces"),input=problem.input
const fixed=input.traces,copper=new RoutedBusCopper(input,fixed)
const windows=getRoutedLengthWindows(input,traces)
const timed=new Set(windows.map(w=>w.trace.pcb_trace_id))
const allBad=traces.filter(t=>copper.hasConflict(t,[...fixed,...traces.filter(o=>o!==t)]))
console.log("ALL_INITIAL_CONTACTS",JSON.stringify(allBad.map(t=>({id:t.pcb_trace_id,owner:t.connection_name,timed:timed.has(t.pcb_trace_id),length:length(t.route),ends:[t.route[0],t.route.at(-1)]}))))
for(const t of allBad){
 if(timed.has(t.pcb_trace_id))throw Error("An already verified timed lane is touching copper")
 const index=traces.indexOf(t),other=[...fixed,...traces.filter(o=>o!==t)]
 const source=input.connections.find(c=>c.name===t.connection_name)
 const points=[t.route[0],t.route.at(-1)].map(end=>{
   const p=source.pointsToConnect.find(p=>Math.hypot(p.x-end.x,p.y-end.y)<1e-6 && (p.layer===end.layer||p.layers?.includes(end.layer)))
   if(!p)throw Error("Termination needs a real matching pad "+JSON.stringify(end))
   return {...p,layer:end.layer}
 })
 const c={...source,pointsToConnect:points}
 const isolated={...input,buses:[],connections:[c],traces:other.map(p=>({...p,isFixed:true}))}
 const window={connection:c,trace:t,from:points[0],to:points[1],initialMm:length(t.route),minMm:0,maxMm:Infinity,targetMm:length(t.route),allowedLayers:windows.find(w=>w.connection.name===c.name).allowedLayers}
 const localCopper=new RoutedBusCopper(isolated,other)
 let route
 if(process.env.METHOD==="native"){
   const p=new Pipeline(isolated)
   p.solve()
   if(!p.solved)throw Error(p.error??"Native clock branch failed")
   const ids=new Set(other.map(t=>t.pcb_trace_id))
   const all=p.getOutputSimpleRouteJson().traces
   const candidates=all.filter(r=>!ids.has(r.pcb_trace_id))
   console.log("NATIVE_CLOCK",candidates.length,candidates.map(r=>[r.connection_name,r.route[0],r.route.at(-1)]))
   if(candidates.length===1)route={...t,route:candidates[0].route}
 }else{
   for(const refine of [false,true]){route=localCopper.plan(window,{trace:t,obstacles:other,refine});if(route)break}
 }
 if(!route||!localCopper.isValidCarrier(window,route)||localCopper.hasConflict(route,other))throw Error("No clear connection to the termination")
 traces[index]=route
}
const errors=traces.filter(t=>!copper.clearsBoard(t)||copper.isSelfShort(t)||copper.hasConflict(t,[...fixed,...traces.filter(o=>o!==t)]))
const reports=busLengthReports(input,traces),good=reports.filter(r=>r.aboveMinimumLength&&r.withinLengthLimit&&(r.toleranceMm===null||r.matched)).length
console.log("ALL_MEMORY_COPPER",JSON.stringify({signals:windows.length,branches:traces.length,rails:fixed.length,physicalErrors:errors.map(t=>t.pcb_trace_id),matched:good}))
if(errors.length||good!==reports.length)throw Error("Copper or timing failed")
mkdirSync("measured",{recursive:true})
for(const [n,v] of [["traces",traces],["matcher-input",problem]])writeFileSync("measured/"+n+".json.gz",gzipSync(JSON.stringify(v)))
writeFileSync("measured/report.json",JSON.stringify({solved:true,good}))
