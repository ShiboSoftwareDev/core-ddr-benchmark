import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {FanoutSolver} from "../fanout/lib/fanout-solver"
import {selectCompatibleCandidates} from "../fanout/lib/select-compatible-candidates"
import {planIsClearOfPlans} from "../fanout/lib/route-bus/plan-mutual-clearance"
import {buildOutputSimpleRouteJson} from "../fanout/lib/build-output"
let {srj,options}=JSON.parse(readFileSync("fresh/case-15.json","utf8"))
function reduced(board,config){
 const s=new FanoutSolver(board,config)
 s.solve();if(s.solved||!s.bestAttempt)return false
 const domains=new Map(s.preparedBuses.map(b=>[b.busId,new Map()]))
 const seen=new Set()
 for(const {plans} of s.routingPrefixCache.values()){
  for(const p of plans){if(seen.has(p))continue;seen.add(p);domains.get(p.busId).set(JSON.stringify([p.trace.route,p.planeEndpointTrace?.route]),p)}
 }
 const idx=new WeakMap()
 const selection=selectCompatibleCandidates({candidateSets:[...domains.values()].map(x=>[...x.values()]),areCompatible:(p,q)=>planIsClearOfPlans({plan:p,otherPlans:[q],srj:s.routingSrj,allowSameNetMerges:s.config.allowSameNetMerges,allowSameNetPlaneMerges:true,clearance:s.config.clearance,segmentIndexes:idx}),maximumSearchStates:s.config.maxLayerCombinations}).selection
 if(!selection)return false
 const plans=s.normalizeCompletePlanCorners(selection)
 if(!plans)return false
 const out=buildOutputSimpleRouteJson({inputSrj:srj,plans,layerNames:s.config.layerNames})
 return s.validateCompletePlans(plans,out).valid
}
function comp(b,names){return b?.filter(b=>b.connectionNames.every(n=>names.has(n)))}
function test(board,spec){try{return reduced(board,spec)}catch(e){return false}}
if(!test(srj,options))throw Error("Case could not be reproduced")
for(const chunk of [4,2,1,1]){
 for(let i=0;i<srj.connections.length;){
  const a=srj.connections.filter((_,j)=>j<i||j>=i+chunk);if(!a.length)break;
  const names=new Set(a.map(c=>c.name));const board={...srj,connections:a,buses:comp(srj.buses,names)},spec={...options,buses:comp(options.buses,names)}
  if(test(board,spec)){srj=board;options=spec}else i+=chunk
 }
}
const sources=srj.connections.flatMap(c=>c.pointsToConnect.filter(p=>p.pcb_port_id))
const required=new Set(srj.obstacles.filter(o=>sources.some(p=>Math.hypot(o.center.x-p.x,o.center.y-p.y)<1e-5)))
console.log("REDUCED_CONNECTIONS",srj.connections.length,"sourcePads",required.size)
for(const chunk of [128,64,32,16,8,4,2,1]){
 let optional=srj.obstacles.filter(o=>!required.has(o))
 for(let i=0;i<optional.length;){
   const reject=new Set(optional.slice(i,i+chunk))
   const board={...srj,obstacles:srj.obstacles.filter(o=>!reject.has(o))}
   if(test(board,options)){srj=board;optional=optional.filter(o=>!reject.has(o))}else i+=chunk
 }
 console.log("REDUCED_REGION",chunk,srj.obstacles.length)
}
const simplify=structuredClone(srj)
const ids=new Set(simplify.connections.flatMap(c=>[c.name,c.source_trace_id,...c.pointsToConnect.flatMap(p=>[p.pointId,p.pcb_port_id])]))
for(const o of simplify.obstacles){delete o.circuitJsonMetadata;o.connectedTo=o.connectedTo.filter(id=>ids.has(id))}
if(test(simplify,options))srj=simplify
mkdirSync("calculated",{recursive:true});const data=JSON.stringify({srj,options})
writeFileSync("calculated/case.json",data)
console.log("MINIMAL_REGRESSION",JSON.stringify({bytes:data.length,connections:srj.connections.length,obstacles:srj.obstacles.length,buses:options.buses?.length}))
if(data.length<40000)console.log("REDUCED_CASE_JSON",data)
