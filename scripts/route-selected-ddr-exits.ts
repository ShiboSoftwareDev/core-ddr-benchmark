import {gzipSync,gunzipSync} from "node:zlib"
import {mkdirSync,readFileSync,writeFileSync,existsSync} from "node:fs"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"
if(!existsSync("../paired/bridge.json.gz")){console.log("NO_JOINT_SOLUTION");process.exit(0)}
const input=JSON.parse(gunzipSync(readFileSync("../paired/bridge.json.gz")).toString())
const solver=new AutoroutingPipelineSolver9_PreloadedTraceGraph(input)
let phase
while(!solver.solved&&!solver.failed){
 const next=solver.getCurrentPhase()
 if(next!==phase){console.log("BRIDGE_PHASE",next,solver.iterations);phase=next}
 if(next==="lengthMatchingSolver"||next==="lengthMatchingPostProcessingSolver"){
  const fixed=solver.preprocessedSrj??input, hd=solver.hdRouteWithTerminalWidthsSolver?.getOutput?.()??solver.simplifiedHdRoutes
  console.log("BRIDGE_HANDOFF",Object.keys(solver).filter(k=>/oute|ixed|ength/i.test(k)).slice(-50))
 }
 solver.step()
}
console.log("BRIDGE_RESULT",JSON.stringify({solved:solver.solved,error:solver.error,it:solver.iterations,phase}))
if(solver.solved){mkdirSync("../routed",{recursive:true});writeFileSync("../routed/routes.json.gz",gzipSync(JSON.stringify(solver.getOutputSimplifiedPcbTraces())))}
