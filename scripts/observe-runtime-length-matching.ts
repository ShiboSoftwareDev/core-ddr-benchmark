import {length} from "../bus-solver/lib/geometry"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "@tscircuit/capacity-autorouter"
import {FanoutSolver} from "../fanout/lib/fanout-solver"
import {buildOutputSimpleRouteJson} from "../fanout/lib/build-output"
import {routePlaneTerminatedBus} from "../fanout/lib/route-bus/route-plane-terminated-bus"
import {routePlaneBusThroughVacantSite} from "../fanout/lib/route-bus/route-plane-bus-through-vacant-site"
import {planIsClearOfPlans} from "../fanout/lib/route-bus/plan-mutual-clearance"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import {getRoutedLengthWindows} from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import {RoutedBusLengthSolver} from "../bus-solver/lib/routed-bus-lengths/routed-bus-length-solver"
import {getCopperLayerNames} from "../fanout/lib/layer-names"

export function routePlaneAndTimingBuses(input, options) {
 if(!input.copperLayerDepthsMm)throw Error("The test board has a laminate but the router did not receive it")
 console.log("SDK_TIMING_STACKUP",JSON.stringify(input.copperLayerDepthsMm))
 const planeBuses=input.buses.filter(b=>b.termination?.type==="plane")
 const planeNames=new Set(planeBuses.flatMap(b=>b.connectionNames))
 const memory={...input,buses:input.buses.filter(b=>b.termination?.type!=="plane"),connections:input.connections.filter(c=>!planeNames.has(c.name))}
 const rails={...input,buses:planeBuses,connections:input.connections.filter(c=>planeNames.has(c.name))}
 const router=new Pipeline(memory)
 let last=""
 while(!router.failed&&!router.solved&&router.getCurrentPhase()!=="lengthMatchingPostProcessingSolver"){
  const next=router.getCurrentPhase()
  if(last!==next){console.log("SDK_GEOMETRY_STAGE",next,router.iterations);last=next}
  router.step()
 }
 if(router.failed)throw Error(router.error??"Initial bus paths could not be routed")
 const originalIds=new Set((input.traces??[]).map(t=>t.pcb_trace_id))
 const stack=getCopperLayerNames(input.layerCount)
 const normalize=t=>({...t,route:t.route.map(p=>p.route_type==="via"&&!input.allowBlindAndBuriedVias?{...p,layers:stack}:p)})
 const timing=router.getNewTracesBeforePowerExpansion().filter(t=>!originalIds.has(t.pcb_trace_id)&&!t.__replaces_pcb_trace_id).map(normalize)
 console.log("NATIVE_JOINT_CARRIERS",timing.length,rails.connections.length,memory.connections.length)
 const fixed=(input.traces??[]).map(normalize)
 const ddr={...memory,traces:fixed,buses:memory.buses.map(b=>({...b,referenceConnectionNames:b.lengthMatchToConnectionNames??b.referenceConnectionNames}))}
 const s=new FanoutSolver(rails,{...options,buses:planeBuses})
 const copper=new RoutedBusCopper(ddr,fixed)
 const hardOptions={...s.config,srj:s.routingSrj,allowSameNetPlaneMerges:true}
 const domains=[]
for (const bus of s.preparedBuses){
 const records=new Map()
 const accept=p=>{
   const key=JSON.stringify([p.trace.route,p.planeEndpointTrace?.route])
   if(records.has(key))return false
   const affected=timing.filter(t=>copper.hasConflict(t,[p.trace,...(p.planeEndpointTrace?[p.planeEndpointTrace]:[])]))
   records.set(key,{p,affected:affected.map(t=>t.connection_name)})
   return false
 }
 const params={...hardOptions,bus,acceptedPlans:[],targetLayer:bus.termination.layer,staticClearanceCache:new Map()}
 routePlaneTerminatedBus({...params,collectAlternative:accept})
 for(const p of routePlaneBusThroughVacantSite(params)??[])accept(p)
 const candidates=[...records.values()]
 if(!candidates.length)throw Error("No physical rail landing: "+bus.busId)
 domains.push({id:bus.busId,candidates})

}
const available=domains.toSorted((a,b)=>Math.min(...b.candidates.map(c=>c.affected.length))-Math.min(...a.candidates.map(c=>c.affected.length))||a.candidates.length-b.candidates.length)
const placed=[],displaced=new Set(),segmentIndexes=new WeakMap()
for(const d of available){
 const choices=d.candidates.filter(c=>planIsClearOfPlans({plan:c.p,otherPlans:placed,srj:s.routingSrj,
  allowSameNetMerges:s.config.allowSameNetMerges,allowSameNetPlaneMerges:true,clearance:s.config.clearance,segmentIndexes}))
 const extra=c=>c.affected.filter(name=>!displaced.has(name)).length
 const best=choices.toSorted((a,b)=>extra(a)-extra(b)||a.affected.length-b.affected.length||a.p.length-b.p.length)[0]
 if(!best)throw Error("No mutually compatible landing "+d.id)
 placed.push(best.p);for(const n of best.affected)displaced.add(n)
}
const output=buildOutputSimpleRouteJson({inputSrj:rails,plans:placed,layerNames:s.config.layerNames})
const validation=s.validateCompletePlans(placed,output)
console.log("SELECTED_PLANE_CANDIDATES",JSON.stringify({plans:placed.length,displaced:[...displaced],valid:validation.valid,issues:validation.issues?.slice(0,3)}))
if(!validation.valid)throw Error("Rejected supply copper")

 const planeTraces=placed.flatMap(p=>[p.trace,p.planeEndpointTrace].filter(Boolean)).map(normalize)
 const locked=[...fixed,...planeTraces]
 const problem={input:{...ddr,traces:locked},routedTraces:timing}
 globalThis.onPhysicalMemoryMatch?.(problem)
 const matcher=new RoutedBusLengthSolver(problem)
 matcher.solve()
 if(!matcher.solved)throw Error(matcher.error??"Bus lengths with supply fanouts remain unresolved")
 console.log("SDK_ROUTED_WITH_LAYER_HEIGHT",matcher.iterations)
 const routed=matcher.getOutput().traces
 const constrained = new Map(getRoutedLengthWindows(problem.input,routed).map(w=>[w.trace.pcb_trace_id,w]))
 for(const [index,trace] of routed.entries()){
   if(constrained.has(trace.pcb_trace_id))continue
   const other=[...locked,...routed.filter(t=>t!==trace)]
   if(!copper.hasConflict(trace,other))continue
   const connection=memory.connections.find(c=>c.name===trace.connection_name)
   const ends=[trace.route[0],trace.route.at(-1)].map(end=>{
     const p=connection.pointsToConnect.find(p=>Math.hypot(p.x-end.x,p.y-end.y)<1e-6 && (p.layer===end.layer||p.layers?.includes(end.layer)))
     if(!p)throw Error("Missing pad on an untimed branch of "+connection.name)
     return {...p,layer:end.layer}
   })
   const branchConnection={...connection,pointsToConnect:ends}
   const branchWindow={connection:branchConnection,trace,from:ends[0],to:ends[1],initialMm:length(trace.route),minMm:0,maxMm:Infinity,targetMm:length(trace.route),allowedLayers:[...constrained.values()].find(w=>w.connection.name===connection.name).allowedLayers}
   const branchCopper=new RoutedBusCopper({...ddr,buses:[],connections:[branchConnection],traces:other},other)
   let replacement
   for(const refine of [false,true]){
     replacement=branchCopper.plan(branchWindow,{trace,obstacles:other,refine})
     if(replacement)break
   }
   if(!replacement)throw Error("Could not reconnect all terminals of "+connection.name)
   routed[index]=replacement
 }
 const violations=routed.flatMap(t=>copper.conflicts(t,[...locked,...routed.filter(o=>o!==t)]).map(o=>[t.pcb_trace_id,o.pcb_trace_id]))
 if(violations.length)throw Error("Remaining fixed-copper contact "+JSON.stringify(violations.slice(0,3)))
 const fanoutTraces=[...planeTraces,...routed]
 return {fanoutTraces,downstreamSimpleRouteJson:{...input,connections:[],buses:[],traces:[...(input.traces??[]),...fanoutTraces]},debugGraphics:router.visualize()}
}
