import {existsSync,mkdirSync,readFileSync,writeFileSync,readdirSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {FanoutSolver} from "../fanout/lib/fanout-solver"
import {buildOutputSimpleRouteJson} from "../fanout/lib/build-output"
import {routePlaneTerminatedBus} from "../fanout/lib/route-bus/route-plane-terminated-bus"
import {routePlaneBusThroughVacantSite} from "../fanout/lib/route-bus/route-plane-bus-through-vacant-site"
import {planIsClearOfPlans} from "../fanout/lib/route-bus/plan-mutual-clearance"
import {getRoutedLengthWindows} from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const save=(p,v)=>writeFileSync("plane-options/"+p+".json.gz",gzipSync(JSON.stringify(v)))
mkdirSync("plane-options",{recursive:true})
const ordinary=read("fresh/phase-2-input.json.gz"),ddr=read("fresh/phase-3-input.json.gz")
const [rails,opts]=existsSync("fresh/fanout-2.json.gz")?read("fresh/fanout-2.json.gz"):[ordinary, {buses:ordinary.buses,allowBlindAndBuriedVias:false,compactBusTracks:true,borderDistribution:"even"}]
const timing=read("matched/matched-traces.json.gz")
console.log("RAM_INPUTS",readdirSync("fresh"),rails.connections.length,rails.traces.length,Object.keys(opts))
const late=new FanoutSolver({...rails,traces:[...rails.traces,...timing]},opts)
late.solve()
console.log("LOCKED_DDR_RAM",JSON.stringify({solved:late.solved,plans:late.bestAttempt?.plans.length,failed:late.bestAttempt?.summary.failedBusIds,error:late.error}))
const s=new FanoutSolver(rails,opts)
const fixed=rails.traces
const copper=new RoutedBusCopper({...ddr,traces:fixed},fixed)
const hardOptions={...s.config,srj:s.routingSrj,allowSameNetPlaneMerges:true}
const [baseProblem]=read("capture/length-matcher-input.json.gz")
const mutable=new Set(getRoutedLengthWindows(baseProblem.input,timing).map(w=>w.trace.pcb_trace_id))
const branches=timing.filter(t=>!mutable.has(t.pcb_trace_id))
console.log("FIXED_BRANCHES",branches.map(t=>[t.pcb_trace_id,t.connection_name]))
const domains=[]
for (const bus of s.preparedBuses){
 const records=new Map()
 const accept=p=>{
   const key=JSON.stringify([p.trace.route,p.planeEndpointTrace?.route])
   if(records.has(key))return false
   if(branches.some(t=>copper.hasConflict(t,[p.trace,...(p.planeEndpointTrace?[p.planeEndpointTrace]:[])])))return false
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
 console.log("RAM_VIA_DOMAIN",JSON.stringify({id:bus.busId,size:candidates.length,min:Math.min(...candidates.map(c=>c.affected.length)),best:candidates.toSorted((a,b)=>a.affected.length-b.affected.length)[0].affected}))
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
console.log("RAM_SELECTION",JSON.stringify({plans:placed.length,displaced:[...displaced],valid:validation.valid,issues:validation.issues?.slice(0,3)}))
if(!validation.valid)throw Error("Rejected supply copper")
const chosen=new Map(placed.flatMap(q=>[q.trace,q.planeEndpointTrace].filter(Boolean)).map(t=>[t.pcb_trace_id,t]))
const combined={...ddr,traces:ddr.traces.map(t=>chosen.has(t.pcb_trace_id)?{...t,route:chosen.get(t.pcb_trace_id).route}:t)}
if(combined.traces.filter(t=>chosen.has(t.pcb_trace_id)).length!==placed.length)throw Error("Unexpected output identities")
save("supply-and-ddr",combined)
save("controller-matched",timing)
save("displaced",[...displaced])
