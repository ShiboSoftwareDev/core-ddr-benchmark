import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {getConnectivityMapFromSimpleRouteJson} from "../lib/utils/getConnectivityMapFromSimpleRouteJson"
import {Pipeline9JointDrcRepairSolver} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/Pipeline9JointDrcRepairSolver"
const p=JSON.parse(gunzipSync(readFileSync("../joint/joint-input.json.gz")).toString())
p.mutatedPreloadedTraceIds=new Set(p.mutatedPreloadedTraceIds)
p.connMap=getConnectivityMapFromSimpleRouteJson(p.srjWithPointPairs)
const invalid=routes=>(routes??[]).flatMap(r=>r.route.slice(1).flatMap((b,i)=>{
 const a=r.route[i];return a.z!==b.z && a.toNextSegmentType!=="through_obstacle" && (a.x!==b.x || a.y!==b.y)?[{id:r.connectionName,root:r.rootConnectionName,delta:Math.hypot(a.x-b.x,a.y-b.y),index:i,a,b}]:[]
}))
const s=new Pipeline9JointDrcRepairSolver(p)
const seen=new Set()
function report(label,routes) {
 if(!routes||seen.has(label))return
 seen.add(label);const bad=invalid(routes);console.log("COPPER_HANDOFF",label,routes.length,bad.length,JSON.stringify(bad.slice(0,2)))
}
let phase=-1
while(!s.solved&&!s.failed){
 const i=Reflect.get(s,"currentPipelineStepIndex")
 if(i!==phase){
  phase=i
  for(const [name,routes] of Object.entries({reconstructed:s.movablePreloadedSections?.map(v=>v.hdRoute),initial:s.exactRepairParams?.hdRoutes,projected:s.clearanceProjectionSolver?.solved?s.clearanceProjectionSolver.getOutput():undefined,bounded:s.initialBoundedRepairCandidate,terminal:s.preRegionalRepairRoutes,regional:s.regionalB01Params?.routes}))report(name,routes)
  console.log("REPAIR_PHASE",i,s.iterations,s.activeSubSolver?.constructor.name)
 }
 try{s.step()}catch(e){console.log("REPAIR_REJECT",String(e));break}
}
console.log("REPAIR_OUTPUT",JSON.stringify({solved:s.solved,failed:s.failed,error:s.error,iterations:s.iterations,stats:s.stats},(key,value)=>Array.isArray(value)&&value.length>20?value.length:value).slice(0,2800))
if(s.solved){mkdirSync("../results",{recursive:true});writeFileSync("../results/ddr-output.json.gz",gzipSync(JSON.stringify({hdRoutes:s.getOutput(),fixedTraces:s.getUpdatedPreloadedTraces(),srj:p.originalSrj})))}
