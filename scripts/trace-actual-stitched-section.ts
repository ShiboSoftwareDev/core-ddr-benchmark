import {mkdirSync,readdirSync,readFileSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"
const read=p=>JSON.parse(gunzipSync(readFileSync("../fresh/"+p)).toString())
const inputs=readdirSync("../fresh").filter(p=>/^phase-\d+-input/.test(p)).toSorted((a,b)=>+b.split("-")[1]-+a.split("-")[1])
const input=read(inputs[0]),p=new Pipeline(input)
let stage
while(!p.solved&&!p.failed){
 stage=p.getCurrentPhase()
 try{p.step()}catch(error){console.log("STITCH_FAILURE_STAGE",stage,String(error));break}
}
const sections=p.portPointPathingSolver.getOutput().changedPreloadedTraceSections
const suspect=sections.find(s=>s.traceId==="source_net_227_mst2_0")
console.log("ACTUAL_STITCH_SECTION",JSON.stringify(suspect).slice(0,4300))
if(suspect){
 const target=suspect.connectionName
 const phases=[p.highDensityRouteSolver?.routes,p.highDensityForceImproveSolver?.getOutput?.(),p.highDensityRepairSolver?.getOutput?.(),p.highDensityStitchSolver?.mergedHdRoutes]
 phases.forEach((paths,i)=>{
  const rows=paths?.filter(r=>r.connectionName===target).map(r=>({pts:r.route.length,a:r.route[0],b:r.route.at(-1),root:r.rootConnectionName,region:r.regionId}))
  console.log("NATIVE_STITCH_FRAGMENTS",i,JSON.stringify(rows??[]).slice(0,9000))
 })
 mkdirSync("../calculated",{recursive:true})
 writeFileSync("../calculated/stitch.json.gz",gzipSync(JSON.stringify({trace:input.traces.find(t=>t.pcb_trace_id===suspect.traceId),section:suspect,stitched:p.highDensityStitchSolver?.mergedHdRoutes})))
}

import {MultipleHighDensityRouteStitchSolver3 as Stitch} from "../lib/solvers/RouteStitchingSolver/MultipleHighDensityRouteStitchSolver3"
if(globalThis.actualStitchParams&&suspect) {
 const actual=globalThis.actualStitchParams
 writeFileSync("../calculated/only-actual-stitch.json.gz",gzipSync(JSON.stringify({actual,suspect})))
 for(const correct of [false,true])for(const same of [false,true]){
  const data={...actual,connections:correct?[suspect.connection]:actual.connections,preferSameLayerTerminalEndpoints:same,allowedLayerTransitionPointKeys:new Set(actual.allowedLayerTransitionPointKeys)}
  const s=new Stitch(data);s.solve()
  console.log("STITCH_CONTROL_TERMINALS",JSON.stringify({correct,same,solved:s.solved,error:s.error,routes:s.mergedHdRoutes.map(r=>({first:r.route[0],last:r.route.at(-1),n:r.route.length}))}))
 }
}
