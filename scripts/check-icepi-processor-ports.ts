import {readFileSync, writeFileSync, mkdirSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"
import {GrowShrinkHighDensityIntraNodeSolver} from "../lib/solvers/HyperHighDensitySolver/GrowShrinkHighDensityIntraNodeSolver/GrowShrinkHighDensityIntraNodeSolver"
const read=name=>JSON.parse(gunzipSync(readFileSync("../fresh/"+name+".json.gz")).toString())
const dir="../calculated"
mkdirSync(dir,{recursive:true})
const save=(name,v)=>writeFileSync(dir+"/"+name+".json.gz",gzipSync(JSON.stringify(v)))
const srj=read("phase-3-input")
const circuit=read("circuit")
const names=new Map(circuit.filter(e=>e.type==="source_net").map(e=>[e.source_net_id,e.name]))
const label=c=>names.get(String(c).match(/source_net_\d+/)?.[0])??c
const output = new Set<string>()
function inspect(node,width){
 if (!node || output.has(node.capacityMeshNodeId)) return
 output.add(node.capacityMeshNodeId)
 const p=node.portPoints
 const rows=[]
 for(let i=0;i<p.length;i++) for(let j=0;j<i;j++){
   const a=p[i],b=p[j],distance=Math.hypot(a.x-b.x,a.y-b.y)
   const na=a.rootConnectionName??a.connectionName,nb=b.rootConnectionName??b.connectionName
   if(a.z===b.z && na!==nb && distance < width+0.000001) rows.push({a,b,distance,nets:[label(na),label(nb)]})
 }
 const data={id:node.capacityMeshNodeId,center:node.center,width:node.width,height:node.height,traceWidth:width,portCount:p.length,close:rows}
 console.log("TERMINAL_PAIRS",JSON.stringify(data).slice(0,12000))
 console.log("TERMINAL_NETS",JSON.stringify(p.map(t=>[t.connectionName,label(t.rootConnectionName??t.connectionName)])))
 save("node-"+node.capacityMeshNodeId,node)
}
const proto=GrowShrinkHighDensityIntraNodeSolver.prototype
const step=proto._step
proto._step=function(){step.call(this);if(this.failed)inspect(this.nodeWithPortPoints,this.constructorParams.traceWidth??srj.minTraceWidth)}
console.log("PROCESSOR_INPUT",JSON.stringify({points:srj.connections.reduce((n,c)=>n+c.pointsToConnect.length,0),nets:srj.connections.length,preloads:srj.traces.length,alreadyFixed:srj.traces.filter(t=>t.isFixed).length,priorNet:label("source_net_123"),layers:srj.layerCount}))
if(process.env.MODE==="completed-fixed")for(const t of srj.traces)t.isFixed=true
const s=new AutoroutingPipelineSolver9_PreloadedTraceGraph(srj,{strictFixedCopperClearance:process.env.MODE==="strict"})
const traceIds = srj.traces.filter(t=>t.pcb_trace_id.includes("source_net_123")||t.connection_name==="source_net_123").map(t=>[t.pcb_trace_id,t.connection_name,t.connectsTo])
console.log("PHYSICAL_SOURCE_ID",JSON.stringify(traceIds))
const nameById=new Map(srj.traces.map(t=>[t.pcb_trace_id,t.connection_name]))
function owner(phase){
 const name="source_net_123"
 const actual=s.connMap.getNetConnectedToId(name)
 const primitive=s.preloadedTraceGraphSolver?.primitives
 if(!primitive){console.log("MAP_STAGE",phase,actual);return}
 const byTrace=new Map(primitive.map(p=>[p.traceId,p.fixedNetId]))
 const discrepancies=[...byTrace].filter(([id,net])=>s.connMap.getNetConnectedToId(nameById.get(id))!==net)
 const rendered=traceIds.map(([id,n])=>[id,s.connMap.getNetConnectedToId(id),byTrace.get(id)])
 const roots= [...new Set([...rendered.flatMap(a=>a.slice(1)),actual].filter(Boolean))].map(id=>[id,(s.connMap.netMap[id]??[]).slice(0,18)])
 console.log("MAP_STAGE",phase,JSON.stringify({actual,rendered,discrepancies:discrepancies.length,roots}).slice(0,4600))
}
let phase, logged=0
while(!s.solved&&!s.failed){
 const next=s.getCurrentPhase()
 if(phase!==next||Date.now()-logged>60000){if(phase!==next)owner(next);console.log("STAGE",next,s.iterations);phase=next;logged=Date.now()}
 s.step()
}
const h=s.highDensityRouteSolver
console.log("PROCESSOR_ROUTE",JSON.stringify({solved:s.solved,error:s.error,it:s.iterations,failedNode:h?.failedNode?.capacityMeshNodeId??h?.failedNode?.nodeId??h?.failedNode?.id??h?.failedNode,phase:s.getCurrentPhase()}).slice(0,4000))
const nodes=s.portPointPathingSolver?.solved?s.portPointPathingSolver.getOutput().nodesWithPortPoints:[]
for(const n of nodes)if(String(s.error).includes(n.capacityMeshNodeId+"."))inspect(n,srj.minTraceWidth)
if(s.solved){
 const traces=s.getOutputSimplifiedPcbTraces()
 save("generated-processor",traces)
 console.log("PROCESSOR_COPPER",traces.length)
}
