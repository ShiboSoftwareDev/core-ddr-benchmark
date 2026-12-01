import {existsSync,mkdirSync,readFileSync,writeFileSync,readdirSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {FanoutSolver} from "../fanout/lib/fanout-solver"
import {buildOutputSimpleRouteJson} from "../fanout/lib/build-output"
import {routePlaneTerminatedBus} from "../fanout/lib/route-bus/route-plane-terminated-bus"
import {routePlaneBusThroughVacantSite} from "../fanout/lib/route-bus/route-plane-bus-through-vacant-site"
import {planIsClearOfPlans} from "../fanout/lib/route-bus/plan-mutual-clearance"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const save=(p,v)=>writeFileSync("plane-options/"+p+".json.gz",gzipSync(JSON.stringify(v)))
mkdirSync("plane-options",{recursive:true})
const ddr=read("fresh/phase-3-input.json.gz")
const stack=Array.from({length:ddr.layerCount},(_,i)=>!i?"top":i===ddr.layerCount-1?"bottom":"inner"+i)
const physical=t=>({...t,route:t.route.map(v=>v.route_type==="via"&&!ddr.allowBlindAndBuriedVias?{...v,layers:stack}:v)})
const timing=read("matched/matched-traces.json.gz").map(physical)
const copper = new RoutedBusCopper(ddr,[])
import {getRoutedLengthWindows} from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
const [baseProblem]=read("capture/length-matcher-input.json.gz")
const windows=getRoutedLengthWindows({...baseProblem.input,traces:[]},timing)
const slack=new Map(windows.map(w=>[w.connection.name,w.maxMm-w.minMm]))
const profiles=[1,2].map(i=>{
 const [rails,opts]=read("fresh/fanout-"+i+".json.gz")
 const srj={...rails,traces:[]}
 return new FanoutSolver(srj,opts)
})
const domains=[]
for(const s of profiles)for (const bus of s.preparedBuses){
 const hardOptions={...s.config,srj:s.routingSrj,allowSameNetPlaneMerges:true}
 const records=new Map()
 const accept=p=>{
   const key=JSON.stringify([p.trace.route,p.planeEndpointTrace?.route])
   if(records.has(key))return false
   const affected=timing.filter(t=>copper.hasConflict(t,[p.trace,...(p.planeEndpointTrace?[p.planeEndpointTrace]:[])].map(physical)))
   records.set(key,{p,affected:affected.map(t=>t.connection_name)})
   return false
 }
 const params={...hardOptions,bus,acceptedPlans:[],targetLayer:bus.termination.layer,staticClearanceCache:new Map()}
 routePlaneTerminatedBus({...params,collectAlternative:accept})
 for(const p of routePlaneBusThroughVacantSite(params)??[])accept(p)
 const candidates=[...records.values()]
 if(!candidates.length)throw Error("No physical rail landing: "+bus.busId)
 domains.push({id:bus.busId,candidates,s})
 console.log("RAM_VIA_DOMAIN",JSON.stringify({id:bus.busId,size:candidates.length,min:Math.min(...candidates.map(c=>c.affected.length)),best:candidates.toSorted((a,b)=>a.affected.length-b.affected.length)[0].affected}))
}
const available=domains.toSorted((a,b)=>Math.min(...b.candidates.map(c=>c.affected.length))-Math.min(...a.candidates.map(c=>c.affected.length))||a.candidates.length-b.candidates.length)
const placed=[],displaced=new Set(),segmentIndexes=new WeakMap()
if(process.env.RANKING==="beam"){
 let states=[{plans:[],hits:new Set(),length:0}]
 for(const d of available){
  const next=new Map()
  for(const state of states){
   const s=d.s
   for(const c of d.candidates){
    const hits=new Set([...state.hits,...c.affected]),key=[...hits].sort().join(",")
    const candidateLength=state.length+c.p.length
    if(next.has(key)&&next.get(key).length<=candidateLength)continue
    if(!planIsClearOfPlans({plan:c.p,otherPlans:state.plans,srj:s.routingSrj,allowSameNetMerges:s.config.allowSameNetMerges,allowSameNetPlaneMerges:true,clearance:s.config.clearance,segmentIndexes}))continue
    next.set(key,{plans:[...state.plans,c.p],hits,length:candidateLength})
   }
  }
  states=[...next.values()].toSorted((a,b)=>a.hits.size-b.hits.size||a.length-b.length).slice(0,32)
  if(!states.length)throw Error("No landing for "+d.id)
 }
 placed.push(...states[0].plans)
 for(const id of states[0].hits)displaced.add(id)
}else for(const d of available){
 const s=d.s
 const choices=d.candidates.filter(c=>planIsClearOfPlans({plan:c.p,otherPlans:placed,srj:s.routingSrj,
  allowSameNetMerges:s.config.allowSameNetMerges,allowSameNetPlaneMerges:true,clearance:s.config.clearance,segmentIndexes}))
 const extra=c=>c.affected.filter(name=>!displaced.has(name)).length
 const cost=c=>c.affected.filter(n=>!displaced.has(n)).reduce((n,id)=>n+1/Math.max(1e-6,slack.get(id)??1),0)
 const best=choices.toSorted((a,b)=>(process.env.RANKING==="shortest"?0:process.env.RANKING==="timing"?cost(a)-cost(b):extra(a)-extra(b))||(process.env.RANKING==="shortest"?0:a.affected.length-b.affected.length)||a.p.length-b.p.length)[0]
 if(!best)throw Error("No mutually compatible landing "+d.id)
 placed.push(best.p);for(const n of best.affected)displaced.add(n)
}
for(const s of profiles){
 const ids=new Set(s.preparedBuses.map(b=>b.busId))
 const mine=placed.filter(p=>ids.has(p.busId))
 const output=buildOutputSimpleRouteJson({inputSrj:s.inputSrj,plans:mine,layerNames:s.config.layerNames})
 const validation=s.validateCompletePlans(mine,output)
 if(!validation.valid)throw Error(JSON.stringify(validation.issues.slice(0,3)))
}
console.log("VALIDATED_JOINT_FIELDS",JSON.stringify({planes:placed.length,displaced:[...displaced],method:process.env.RANKING}))
const chosen=new Map(placed.flatMap(q=>[q.trace,q.planeEndpointTrace].filter(Boolean)).map(t=>[t.pcb_trace_id,t]))
const combined={...ddr,traces:ddr.traces.map(t=>chosen.has(t.pcb_trace_id)?{...t,route:chosen.get(t.pcb_trace_id).route}:t)}
if(placed.length!==29 || combined.traces.filter(t=>chosen.has(t.pcb_trace_id)).length!==placed.length)throw Error("Unexpected output identities")
const compared=timing.filter(t=>copper.hasConflict(t,combined.traces.map(physical))).map(t=>t.connection_name)
console.log("PREDICTED_VS_FINAL_PLATED_CONTACTS",JSON.stringify({predicted:[...displaced].sort(),actual:[...new Set(compared)].sort(),counts:{input:ddr.traces.length,candidates:chosen.size,combined:combined.traces.length}}))
save("supply-and-ddr",combined)
save("controller-matched",timing)
save("displaced",[...displaced])
