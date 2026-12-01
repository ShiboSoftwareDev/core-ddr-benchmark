import { readFileSync, mkdirSync, writeFileSync } from "node:fs"
import { gunzipSync, gzipSync } from "node:zlib"
import { AutoroutingPipelineSolver9_PreloadedTraceGraph } from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"

const read = (file: string) => JSON.parse(gunzipSync(readFileSync("../fresh/" + file + ".json.gz")).toString())
const srj = read("phase-"+process.env.PHASE_INDEX+"-input")
const circuit = read("circuit")
const planeNetIds = new Set(circuit.filter(e=>e.type==="source_net" && (e.name==="GND" || e.is_power || e.is_ground || e.name.startsWith("VCC_"))).map(e=>e.source_net_id))
if(process.env.SAMPLE==="signals") srj.connections = srj.connections.filter(c=>!planeNetIds.has(c.name))
if(process.env.SAMPLE==="power") srj.connections = srj.connections.filter(c=>planeNetIds.has(c.name))
console.log("INPUT_COUNTS",srj.connections.length,srj.connections.reduce((n,c)=>n+c.pointsToConnect.length,0),srj.traces?.length)
const s = new AutoroutingPipelineSolver9_PreloadedTraceGraph(srj, { strictFixedCopperClearance: true })
const start=Date.now()
let lastPhase, lastLog=0
const summary = (x) => !x ? null : Object.fromEntries(Object.entries(x).filter(([k,v])=>/route|current|unrout|comput|queue|conflict|failed|iteration|progress|error/i.test(k)&&k!=="activeSubSolver").map(([k,v])=>[k, Array.isArray(v)? v.length: v instanceof Map || v instanceof Set ? v.size:typeof v==="string"?v.slice(0,450):typeof v==="object"?v?.connectionName??v?.name: v]))
function chain(x) {const cs=[];while(x&&cs.length<9){cs.push({solver:x.constructor.name,stats:summary(x)});x=x.activeSubSolver}return cs}
while(!s.solved&&!s.failed) {
 const phase=s.getCurrentPhase()
 const sub=s.activeSubSolver,child=sub?.activeSubSolver
 if(phase!==lastPhase||Date.now()-lastLog>20000){
   console.log("STAGE", Math.round((Date.now()-start)/1000),phase,s.iterations,JSON.stringify(chain(sub)).slice(0,2400))
   lastPhase=phase;lastLog=Date.now()
 }
 try {s.step()} catch(error) {console.error("STEP_EXCEPTION",String(error))}
 if(sub?.failed) console.log("FAILING_STAGE",phase,JSON.stringify(chain(sub)).slice(0,4500),JSON.stringify(chain(child)).slice(0,2300))
}
console.log("ROUTE_DIAG",JSON.stringify({solved:s.solved,failed:s.failed,error:s.error,phase:s.getCurrentPhase(),iterations:s.iterations,ms:Date.now()-start,stats:summary(s.portPointPathingSolver)}).slice(0,3500))
if(s.solved){
 const out=s.getOutputSimplifiedPcbTraces()
 mkdirSync("../calculated",{recursive:true})
 writeFileSync("../calculated/ordinary.json.gz",gzipSync(JSON.stringify(out)))
 console.log("ORDINARY_COPPER",out.length)
}
