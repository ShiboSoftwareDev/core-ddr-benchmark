
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"
const read=p=>JSON.parse(gunzipSync(readFileSync("../fresh/"+p)).toString())
const phases=readdirSync("../fresh").filter(n=>/^phase-\d+-input/.test(n)).toSorted((a,b)=>+a.split("-")[1]-+b.split("-")[1]).map(read)
const ddr=phases.find(s=>s.buses?.some(b=>b.maxLengthSkew!==undefined))
const ids=new Set(ddr.buses.filter(b=>b.termination?.type!=="plane").flatMap(b=>[...b.connectionNames,...b.lengthMatchToConnectionNames??[]]))
if(ids.size!==50)throw Error("Wrong number of timed nets "+ids.size)
const input=phases.at(-1)
const mode=process.env.MODE
const fixed=input.traces.filter(t=>ids.has(t.connection_name))
for(const t of fixed)t.isFixed=true
console.log("TIMED_INPUT",JSON.stringify({locked:fixed.length,base:input.traces.length,io:input.connections.length}))
const start=Date.now(),router=new Pipeline(input)
if(mode==="shared")router.protectVias="shared"
let last="",logged=0
while(!router.solved&&!router.failed){
 const stage=router.getCurrentPhase()+"-"+router.protectVias
 if(stage!==last||Date.now()-logged>60000){console.log("ACTUAL_STAGE",stage,router.iterations);last=stage;logged=Date.now()}
 router.step()
}
console.log("LOCKED_BUS_ORDINARY",JSON.stringify({success:router.solved,error:router.error,ms:Date.now()-start,mode:router.protectVias}))
if(!router.solved)throw Error(router.error)
const traces=router.getOutputSimpleRouteJson().traces
const after=new Map(traces.map(t=>[t.pcb_trace_id,t]))
for(const trace of fixed){
 const replacement=after.get(trace.pcb_trace_id)
 if(!replacement||JSON.stringify(replacement.route)!==JSON.stringify(trace.route))throw Error("Timed trace modified "+trace.pcb_trace_id)
}
mkdirSync("../result",{recursive:true})
writeFileSync("../result/generated-processor.json.gz",gzipSync(JSON.stringify(router.getOutputSimplifiedPcbTraces())))
writeFileSync("../result/after.json.gz",gzipSync(JSON.stringify(traces)))
console.log("NEW_ORDINARY_STATE",JSON.stringify({traces:traces.length,locked:fixed.length,ordinary:input.connections.length}))
