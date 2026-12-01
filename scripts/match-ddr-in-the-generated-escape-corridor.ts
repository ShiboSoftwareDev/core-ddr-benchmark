import {existsSync,readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {RoutedBusLengthSolver} from "../bus-solver/lib/routed-bus-lengths/routed-bus-length-solver"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import {getRoutedLengthWindows} from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import {routedCopperLength} from "../bus-solver/lib/routed-copper-length"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString()),save=(p,doc)=>writeFileSync(p,gzipSync(JSON.stringify(doc)))
const model=read("height/input.json.gz"),original=read("height/output.json.gz").traces,stage=process.env.COPPER,stack=["top","inner1","inner2","bottom"]
const circuit=read("fresh/circuit.json.gz"),ground=circuit.find(e=>e.type==="source_net"&&e.name==="GND").source_net_id
const timed=new Set(model.connections.map(c=>c.name))
let input,routes,held
if(stage==="keep-signal-access"){
 const prior=read("landings/input.json.gz"),generated=read("landings/output.json.gz").traces
 routes=generated.filter(t=>timed.has(t.connection_name));const cu=new RoutedBusCopper(model,model.traces)
 held=generated.filter(t=>!timed.has(t.connection_name)&&!(t.connection_name===ground&&cu.hasConflict(t,routes)))
 const deferred=generated.filter(t=>!timed.has(t.connection_name)&&!held.includes(t))
 if(deferred.some(t=>!t.pcb_trace_id.startsWith("future-pad-")))throw Error("A required power landing would be lost")
 console.log("FANOUTS_STILL_BEFORE_DDR",JSON.stringify({landings:held.length,deferredGround:deferred.map(t=>t.pcb_trace_id)}))
 input={...model,traces:held}
}else{
 const geo=read("profile/initial-matched-problem.json.gz")
 routes=geo.routedTraces;held=model.traces
 const outer=p=>p==="top"?"top":"bottom"
 const toOuter=t=>({...t,route:t.route.map(p=>p.route_type==="via"?{...p,from_layer:outer(p.from_layer),to_layer:outer(p.to_layer),layers:["top","bottom"]}:{...p,layer:outer(p.layer)})})
 input={...geo.input,buses:model.buses.map(b=>({...b,allowedLayers:["top","bottom"]})),connections:model.connections,traces:held.map(toOuter),copperLayerDepthsMm:{top:model.copperLayerDepthsMm.top,bottom:model.copperLayerDepthsMm.bottom}}
}
const fixed=input.traces,physics=new RoutedBusCopper(input,fixed)
const windows=getRoutedLengthWindows(input,routes),byId=new Map(windows.map(w=>[w.trace.pcb_trace_id,w]))
const issues=ts=>ts.flatMap(t=>{
 const w=byId.get(t.pcb_trace_id),contacts=physics.conflicts(t,[...fixed,...ts.filter(x=>x!==t)]),valid=!w||physics.isValidCarrier(w,t)
 return valid&&!contacts.length?[]:[{name:t.connection_name,id:t.pcb_trace_id,contacts:contacts.map(x=>x.pcb_trace_id),length:routedCopperLength(input,t.route),min:w?.minMm,max:w?.maxMm,target:w?.targetMm,inWindow:w&&physics.meetsWindow(w,t),padClear:physics.clearsBoard(t),noSelf:!physics.isSelfShort(t)}]
})
mkdirSync("fit-result",{recursive:true})
const normalize=t=>({...t,route:t.route.map(p=>p.route_type==="via"?{...p,layers:stack}:p)})
const record=(ts,iter)=>{
 const bad=issues(ts)
 console.log("JOINT_TIMING_AND_ACCESS",JSON.stringify({stage,iteration:iter,remaining:bad.length,sample:bad.slice(0,5)}))
 const exportModel={...model,traces:held}
 const exported=[...held,...ts.map(normalize)]
 save("fit-result/input.json.gz",exportModel);save("fit-result/output.json.gz",{traces:exported});writeFileSync("fit-result/remaining.json",JSON.stringify(bad))
 save("fresh/phase-1-input.json.gz",exportModel);save("fresh/phase-1-output.json.gz",{traces:exported})
 return bad.length
}
record(routes,0)
if(stage==="keep-signal-access"){
 const sources=[original,...["firstfit","secondfit"].filter(d=>existsSync(d+"/output.json.gz")).map(d=>read(d+"/output.json.gz").traces)]
 for(const w of windows){
  const i=routes.findIndex(t=>t.pcb_trace_id===w.trace.pcb_trace_id),t=routes[i]
  if(physics.isValidCarrier(w,t)&&!physics.hasConflict(t,fixed))continue
  const other=[...fixed,...routes.filter(k=>k!==t)]
  for(const group of sources){
   const alt=group.find(q=>q.pcb_trace_id===t.pcb_trace_id&&q.connection_name===t.connection_name)
   if(alt&&physics.isValidCarrier(w,alt)&&!physics.hasConflict(alt,other)){routes[i]=alt;console.log("RETAIN_MATCHED_TRACE",t.connection_name);break}
  }
 }
}
const problem={input,routedTraces:routes},solver=new RoutedBusLengthSolver(problem)
if(record(routes,1))while(!solver.solved&&!solver.failed){
 solver.step()
 if(solver.iterations%15===0)record(solver.routes,solver.iterations)
}
record(solver.solved?solver.getOutput().traces:solver.routes?.length?solver.routes:routes,-1)
console.log("FITTED_CURRENT_LAYERS",solver.solved,solver.error)
