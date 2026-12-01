import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"
import {createPipeline9AutoroutingDrcEvaluator as getEvaluator} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/createPipeline9AutoroutingDrcEvaluator"
const read=p=>JSON.parse(gunzipSync(readFileSync("../fresh/"+p+".json.gz")).toString())
const srj=read("phase-9-input"),native=read("phase-9-output").traces
const p=new Pipeline(srj);p.solve()
let routes
try{routes=p.getOutputSimplifiedPcbTraces()}catch(e){console.log("FAILED_ETHERNET",String(e),p.error)}
const oldIds=new Set(srj.traces.map(t=>t.pcb_trace_id))
const before=native.filter(t=>!oldIds.has(t.pcb_trace_id)||t.__replaces_pcb_trace_id)
for(const tol of [undefined,1e-9]){
 const evaluate=getEvaluator({inputSrj:srj,srjWithPointPairs:p.srjWithPointPairs??srj,includeBoardClearance:true,clearanceTolerance:tol,drcOptions:{traceClearance:srj.minTraceToPadEdgeClearance,viaToPadClearance:srj.minViaEdgeToPadEdgeClearance,holeClearance:srj.minTraceToHoleEdgeClearance}})
 for(const [name,traces] of [["before",before],["current",routes]]){
   if(!traces)continue
   const {errors}=evaluate(traces)
   const examples=errors.filter(e=>/pad|trace/i.test(e.error_type??e.type??"")).slice(0,7)
   console.log("ETHERNET_COPPER_SCORES",JSON.stringify({name,tol,errors:errors.length,examples}).slice(0,3500))
 }
}
if(routes){mkdirSync("../calculated",{recursive:true});writeFileSync("../calculated/generated-processor.json.gz",gzipSync(JSON.stringify(routes)))}
