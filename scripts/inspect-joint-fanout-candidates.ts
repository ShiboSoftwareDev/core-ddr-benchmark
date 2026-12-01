import {mkdirSync,readFileSync,writeFileSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {FanoutSolver} from "../fanout/lib/fanout-solver"
import {routeBusAlternatives} from "../fanout/lib/route-bus"
import {routePlaneBusThroughVacantSite} from "../fanout/lib/route-bus/route-plane-bus-through-vacant-site"
import {planIsClearOfPlans} from "../fanout/lib/route-bus/plan-mutual-clearance"
import {selectCompatibleCandidates} from "../fanout/lib/select-compatible-candidates"
import {buildOutputSimpleRouteJson} from "../fanout/lib/build-output"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const args=read("fresh/fanout-1.json.gz")
const s=new FanoutSolver(...args)
const seen=new WeakSet(),pool=new Map()
function add(route){
 if(!route||seen.has(route))return
 seen.add(route)
 const plans=pool.get(route.busId)??new Map()
 const key=JSON.stringify(route.trace.route)
 if(!plans.has(key)&&plans.size<100)plans.set(key,route)
 pool.set(route.busId,plans)
}
const set=s.setInProgressPlans
s.setInProgressPlans=function(step){for(const plan of step.plans??[])add(plan);return set.call(this,step)}
s.solve()
const buses=s.preparedBuses,config=s.config,srj=s.routingSrj,best=s.bestAttempt
for(const plan of best.plans)add(plan)
console.log("NATIVE_DOMAINS",JSON.stringify({pins:buses.length,connected:best.plans.length,failed:best.summary.failedBusIds,domains:buses.map(b=>[b.busId,b.termination.type,pool.get(b.busId)?.size??0])}).slice(0,9400))
const m=new WeakMap()
const compatible=(first,second)=>planIsClearOfPlans({plan:first,otherPlans:[second],srj,allowSameNetMerges:!!config.allowSameNetMerges,allowSameNetPlaneMerges:true,clearance:config.clearance,segmentIndexes:m})
const byId=new Map(buses.map((b,i)=>[b.busId,i]))
const solve=()=>selectCompatibleCandidates({candidateSets:buses.map(b=>[...pool.get(b.busId)?.values()??[]]),areCompatible:compatible,maximumSearchStates:25000})
function evaluate(result,pass){
 let valid=false
 if(result.selection){
  const plans=s.normalizeCompletePlanCorners(result.selection)
  if(plans){const out=buildOutputSimpleRouteJson({inputSrj:s.inputSrj,plans,layerNames:config.layerNames});const check=s.validateCompletePlans(plans,out);valid=check.valid
   console.log("FULL_FANOUT_VALIDATION",JSON.stringify(check).slice(0,1700))
   if(valid){mkdirSync("calculated",{recursive:true});writeFileSync("calculated/full-fanout.json.gz",gzipSync(JSON.stringify(out)))}
  }
 }
 console.log("SELECTION",JSON.stringify({pass,valid,states:result.searchStates,domains:result.emptyDomainIndices.map(i=>buses[i].busId),involved:result.conflictDomainIndices.map(i=>buses[i].busId)}))
 return valid
}
let selection=solve()
if(evaluate(selection,"visited"))process.exit(0)
for(let pass=0;pass<3;pass++){
 const target=new Set([...selection.conflictDomainIndices,...best.summary.failedBusIds.map(id=>byId.get(id))])
 let added=0
 for(const i of target){
  const b=buses[i],layerSet=b.termination.type==="plane"?[b.termination.layer]:b.routableEscapeLayers??b.allowedLayers??config.escapeLayers??config.layerNames
  const initial=pool.get(b.busId)?.size??0
  const other=best.plans.filter(p=>p.busId!==b.busId)
  const contexts=pass===0?[[],other]:[other.filter(p=>!target.has(byId.get(p.busId))),...other.filter(p=>target.has(byId.get(p.busId))).map(drop=>other.filter(p=>p!==drop))]
  for(const acceptedPlans of contexts)for(const targetLayer of layerSet){
    const params={...config,bus:b,srj,targetLayer,acceptedPlans,allowSameNetPlaneMerges:true,staticClearanceCache:new Map()}
    for(const plans of routeBusAlternatives(params,8))for(const p of plans)add(p)
    if (b.termination.type==="plane")for(const p of routePlaneBusThroughVacantSite(params)??[])add(p)
  }
  const size=pool.get(b.busId)?.size??0;added+=size-initial
  console.log("BOUNDARY_OPTIONS",b.busId,b.termination.type,initial,size)
 }
 selection=solve()
 if(evaluate(selection,"refined-"+pass)||!added)break
}
