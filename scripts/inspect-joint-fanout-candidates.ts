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
const finalized=[], attempts=[]
const strategy=s.evaluateAssignmentWithStrategySteps, assignment=s.evaluateAssignmentSteps
s.evaluateAssignmentWithStrategySteps=function*(...args){const result=yield*strategy.apply(this,args);finalized.push(result.plans);return result}
s.evaluateAssignmentSteps=function*(...args){const result=yield*assignment.apply(this,args);attempts.push(result.plans);return result}
s.solve()
const buses=s.preparedBuses,config=s.config,srj=s.routingSrj,best=s.bestAttempt
let pool=new Map()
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
for(const [pass,inputs] of [
 ["strategies",finalized],["assignments",attempts],["routing-prefix-cache",[...s.routingPrefixCache.values()].map(v=>v.plans)]
]){
 pool=new Map()
 const seen=new WeakSet()
 for(const plans of inputs)for(const plan of plans){
  if(seen.has(plan))continue
  seen.add(plan)
  let domain=pool.get(plan.busId)
  if(!domain){domain=new Map();pool.set(plan.busId,domain)}
  const key=JSON.stringify([plan.trace.route,plan.planeEndpointTrace?.route]);if(!domain.has(key))domain.set(key,plan)
 }
 console.log("CACHED_DOMAINS",JSON.stringify({pass,snapshots:inputs.length,unique:[...pool.values()].reduce((n,q)=>n+q.size,0),range:buses.map(b=>pool.get(b.busId)?.size??0).sort((a,b)=>a-b).filter((_,i,l)=>i===0||i===l.length-1)}))
 evaluate(solve(),pass)
}
