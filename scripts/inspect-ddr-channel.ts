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
const phase1=read("phase-1-input"),phase2=read("phase-2-input")
const aliases=new Map(srj.connections.flatMap(c=>c.pointsToConnect.filter(p=>p.pointId).map(p=>[p.pointId,c.name])))
const lengths=t=>t.route.slice(1).reduce((n,p,i)=>n+(p.route_type==="wire"&&t.route[i].route_type==="wire"&&p.layer===t.route[i].layer?Math.hypot(p.x-t.route[i].x,p.y-t.route[i].y):0),0)
const endpoints=new Map()
for(const p of srj.connections.flatMap(c=>c.pointsToConnect))endpoints.set(p.pointId,p)
const traceByPort=new Map(),absent=[]
for (const t of srj.traces){
 const ref=t.connectsTo?.find(id=>aliases.has(id))
 if(!ref){absent.push([t.connection_name,t.connectsTo]);continue}
 traceByPort.set(ref,t)
 if (process.env.MODE!=="native") t.connection_name=aliases.get(ref)
}
const bounds=[]
for(const c of srj.connections){
 const paths=srj.buses.flatMap(b=>b.lengthMatchingPaths??[]).filter(p=>p.connectionName===c.name)
 const bs=srj.buses.filter(b=>b.connectionNames.includes(c.name))
 const [a,b]=c.pointsToConnect.filter(p=>traceByPort.has(p.pointId))
 if(!a||!b)continue
 const prefix=lengths(traceByPort.get(a.pointId))+lengths(traceByPort.get(b.pointId))
 const bridge=Math.hypot(a.x-b.x,a.y-b.y)
 const max=Math.min(...bs.map(b=>b.maxLength??Infinity))
 bounds.push({net:label(c.name),prefix,bridge,lower:prefix+bridge,max,impossible:prefix+bridge>max+1e-6})
}
console.log("COPPER_LOWER_BOUNDS",JSON.stringify({connected:traceByPort.size,withoutElectricalTarget:absent.length,sample:absent.slice(-3),signals:bounds.length,impossible:bounds.filter(b=>b.impossible).length,worst:bounds.filter(b=>Number.isFinite(b.max)).sort((a,b)=>(b.lower-b.max)-(a.lower-a.max)).slice(0,9),firstFixed:srj.traces.filter(t=>t.connectsTo?.length).slice(9,13).map(t=>[t.connection_name,t.connectsTo])}))
if(process.env.MODE==="pad-obstacles") {
 const components=new Set(srj.obstacles.filter(o=>o.isFanoutSourceKeepout).map(o=>o.componentId))
 srj.obstacles=[...srj.obstacles.filter(o=>!o.isFanoutSourceKeepout),...phase1.obstacles.filter(o=>components.has(o.componentId))]
}
const s=new AutoroutingPipelineSolver9_PreloadedTraceGraph(srj,{strictFixedCopperClearance:process.env.MODE==="strict"})
let phase, logged=0
while(!s.solved&&!s.failed){
 const next=s.getCurrentPhase()
 if(phase!==next||Date.now()-logged>60000){console.log("STAGE",next,s.iterations);phase=next;logged=Date.now()}
 s.step()
}
const m=s.connMap
const pairCon=s.srjWithPointPairs.connections
const pathOut=s.portPointPathingSolver?.solved?s.portPointPathingSolver.getOutput():{}
console.log("HANDOFF_OUTPUT",Object.keys(pathOut))
const orig=new Map(srj.traces.map(t=>[t.pcb_trace_id,t.connection_name]))
const changed=pathOut.changedPreloadedTraceSections??[]
const saved=new Map(changed.map(t=>[t.connectionName,orig.get(t.traceId)]))
const declared=new Map(pairCon.map(c=>[c.name,c.name]))
const errors=new Map()
let count=0
for(const n of pathOut.nodesWithPortPoints??[]){
 for(const p of n.portPoints){
  const name=saved.get(p.connectionName)??declared.get(p.connectionName)
  if(!name)continue
  count++
  const expected=m.getNetConnectedToId(name)??name
  const actual=m.getNetConnectedToId(p.rootConnectionName??p.connectionName)??p.rootConnectionName??p.connectionName
  if(expected!==actual)errors.set(p.connectionName,[name,expected,p.rootConnectionName,actual])
 }
}
console.log("OWNER_AUDIT",JSON.stringify({count,incorrect:errors.size,examples:[...errors].slice(0,8)}))
const h=s.highDensityRouteSolver
const bad=h?.failedNode
if (bad && typeof bad==="object")console.log("NEXT_FAILURE",JSON.stringify(bad).slice(0,5400))
console.log("PROCESSOR_ROUTE",JSON.stringify({solved:s.solved,error:s.error,it:s.iterations,failedNode:h?.failedNode?.capacityMeshNodeId??h?.failedNode?.nodeId??h?.failedNode?.id??h?.failedNode,phase:s.getCurrentPhase()}).slice(0,4000))
const nodes=s.portPointPathingSolver?.solved?s.portPointPathingSolver.getOutput().nodesWithPortPoints:[]
for(const n of nodes)if(String(s.error).includes(n.capacityMeshNodeId+"."))inspect(n,srj.minTraceWidth)
if(s.solved){
 const traces=s.getOutputSimplifiedPcbTraces()
 save("generated-processor",traces)
 console.log("PROCESSOR_COPPER",traces.length)
}
