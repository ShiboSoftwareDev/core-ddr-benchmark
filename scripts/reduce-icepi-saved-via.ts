import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gunzipSync} from "node:zlib"
import {getConnectivityMapFromSimpleRouteJson} from "../lib/utils/getConnectivityMapFromSimpleRouteJson"
import {Pipeline9JointDrcRepairSolver} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/Pipeline9JointDrcRepairSolver"
import {getRepairViaGeometry} from "../node_modules/@tscircuit/repair04/lib/getRepairViaGeometry"
const p=JSON.parse(gunzipSync(readFileSync("../joint/joint-input.json.gz")).toString())
const originals=p.originalSrj.traces.filter(t=>t.connection_name==="source_trace_130")
const traces=p.updatedPreloadedTraces.filter(t=>t.connection_name==="source_trace_130")
console.log("ACTUAL_VIA",JSON.stringify({originals,traces}).slice(0,3500))
const via=traces[0].route.find(p=>p.route_type==="via")
const distance=p=>Math.hypot(p.x-via.x,p.y-via.y)
const nearRoute=r=>Math.min(...r.route.map(distance))
const ordered=p.newHdRoutes.toSorted((a,b)=>nearRoute(a)-nearRoute(b))
let chosen
for(const count of [1,2,4,8]){
 const routes=ordered.slice(0,count)
 const names=new Set(routes.flatMap(r=>[r.connectionName,r.rootConnectionName]))
 const obs=p.obstacles.filter(o=>distance(o.center)<1.75+Math.hypot(o.width,o.height)/2 || o.connectedTo.some(id=>names.has(id)))
 const crop=srj=>({...srj,obstacles:obs,connections:srj.connections.filter(c=>names.has(c.name)||names.has(c.__netConnectionName)),traces, differentialPairs:[],buses:[]})
 const fixture={srj:crop(p.srj),originalSrj:{...crop(p.originalSrj),traces:originals},newConnections:p.newConnections.filter(c=>names.has(c.name)),newHdRoutes:routes,updatedPreloadedTraces:traces,
  originalNewHdRoutes:p.originalNewHdRoutes.filter(r=>names.has(r.connectionName)),mutatedPreloadedTraceIds:p.mutatedPreloadedTraceIds.filter(id=>traces.some(t=>id===t.pcb_trace_id)),layerCount:p.layerCount,defaultViaDiameter:p.defaultViaDiameter,defaultViaHoleDiameter:p.defaultViaHoleDiameter,effort:1,colorMap:{}}
 const solve=new Pipeline9JointDrcRepairSolver({...fixture,srjWithPointPairs:fixture.srj,obstacles:obs,mutatedPreloadedTraceIds:new Set(fixture.mutatedPreloadedTraceIds),connMap:getConnectivityMapFromSimpleRouteJson(fixture.srj)})
 const section=solve.movablePreloadedSections?.find(s=>s.originalTrace.connection_name==="source_trace_130")
 if(!section){console.log("REDUCE_TRY",count,obs.length,"no selected preload");continue}
 let valid=true; try {getRepairViaGeometry(section.hdRoute,p.layerCount)} catch {valid=false}
 console.log("REDUCED_VIA",JSON.stringify({newRoutes:routes.length,obstacles:obs.length,valid,initialErrors:solve.stats.initialJointDrcIssueCount,section:section.hdRoute}).slice(0,1500))
 let error;try{solve.solve()}catch(e){error=String(e)}
 console.log("REDUCED_REPAIR",JSON.stringify({solved:solve.solved,failed:solve.failed,error:error??solve.error,initial:solve.stats.initialJointDrcIssueCount,remaining:solve.stats.finalDrcIssueCount}))
 chosen=fixture;break
}
if(chosen){mkdirSync("../results",{recursive:true});writeFileSync("../results/fixture.json",JSON.stringify(chosen))}
