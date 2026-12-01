import {readFileSync, writeFileSync, mkdirSync,readdirSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"
import {GrowShrinkHighDensityIntraNodeSolver} from "../lib/solvers/HyperHighDensitySolver/GrowShrinkHighDensityIntraNodeSolver/GrowShrinkHighDensityIntraNodeSolver"
const read=name=>JSON.parse(gunzipSync(readFileSync("../fresh/"+name+".json.gz")).toString())
const dir="../calculated"
mkdirSync(dir,{recursive:true})
const save=(name,v)=>writeFileSync(dir+"/"+name+".json.gz",gzipSync(JSON.stringify(v)))
const lastInput = readdirSync("../fresh").map(p=>p.match(/^phase-(\d+)-input\.json\.gz$/)).filter(Boolean).map(m=>+m[1]).sort((a,b)=>b-a)[0]
const srj=read("phase-"+process.env.PHASE+"-input")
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
 console.log("ACTUAL_NODE_PORTS",JSON.stringify(node).slice(0,9000))
 const close=(x,y)=>Math.abs(x-node.center.x)<node.width/2+0.6&&Math.abs(y-node.center.y)<node.height/2+0.6
 const near=srj.obstacles.filter(o=>Math.abs(node.center.x-o.center.x)<(node.width+o.width)/2+0.6 && Math.abs(node.center.y-o.center.y)<(node.height+o.height)/2+0.6).map(o=>[o.center,o.width,o.height,o.layers,o.connectedTo?.slice(0,6)])
 const copper=srj.traces.flatMap(t=>{const ps=t.route.flatMap((q,i)=>{const r=t.route[i+1];if(close(q.x,q.y)||r&&Math.abs((r.x+q.x)/2-node.center.x)<Math.abs(r.x-q.x)/2+node.width/2&&Math.abs((r.y+q.y)/2-node.center.y)<Math.abs(r.y-q.y)/2+node.height/2) return [[q,r]];return []});return ps.length?[{id:t.pcb_trace_id,owner:t.connection_name,near:ps}]:[]})
 console.log("ACTUAL_NODE_PADS",JSON.stringify(near).slice(0,6000))
 console.log("ACTUAL_NODE_TRACES",JSON.stringify(copper).slice(0,9000))
 save("local-copper-"+node.capacityMeshNodeId.replaceAll(":","_"),{node,near,copper})
 const gates=p.map(p=>{
   const vias=srj.traces.flatMap(t=>t.route.filter(q=>q.route_type==="via").map(q=>({net:t.connection_name,id:t.pcb_trace_id,x:q.x,y:q.y,gap:Math.hypot(q.x-p.x,q.y-p.y)-(q.via_diameter??srj.minViaPadDiameter)/2-width/2}))).toSorted((a,b)=>a.gap-b.gap).slice(0,2)
   return {n:p.connectionName,z:p.z,x:p.x,y:p.y,vias}
 })
 console.log("PORT_DRILL_GAPS",JSON.stringify(gates).slice(0,7500))
 console.log("TERMINAL_NETS",JSON.stringify(p.map(t=>[t.connectionName,label(t.rootConnectionName??t.connectionName)])))
 save("node-"+node.capacityMeshNodeId.replaceAll(":","_"),node)
}
const proto=GrowShrinkHighDensityIntraNodeSolver.prototype
const step=proto._step
proto._step=function(){step.call(this);if(this.failed)inspect(this.nodeWithPortPoints,this.constructorParams.traceWidth??srj.minTraceWidth)}
console.log("PROCESSOR_INPUT",JSON.stringify({points:srj.connections.reduce((n,c)=>n+c.pointsToConnect.length,0),nets:srj.connections.length,preloads:srj.traces.length,alreadyFixed:srj.traces.filter(t=>t.isFixed).length,priorNet:label("source_net_123"),layers:srj.layerCount}))
if(process.env.MODE==="immutable-copper")for(const t of srj.traces)t.isFixed=true
const s=new AutoroutingPipelineSolver9_PreloadedTraceGraph(srj,{strictFixedCopperClearance:process.env.MODE==="strict"})
let phase, logged=0
while(!s.solved&&!s.failed){
 const next=s.getCurrentPhase()
 if(phase!==next||Date.now()-logged>60000){console.log("STAGE",next,s.iterations);phase=next;logged=Date.now()}
 s.step()
}
const m=s.connMap
const pairCon=s.srjWithPointPairs?.connections??[]
const pathOut=s.portPointPathingSolver?.solved?s.portPointPathingSolver.getOutput():{}
console.log("HANDOFF_OUTPUT",Object.keys(pathOut))
const orig=new Map(srj.traces.map(t=>[t.pcb_trace_id,t.connection_name]))
const changed=pathOut.changedPreloadedTraceSections??[]
const oldAnchor = s.preloadedTraceGraphSolver?.primitives?.find(p=>p.traceId==="source_net_123_mst2_0")
console.log("MAP_NAMESPACE",JSON.stringify({source:oldAnchor?.fixedNetId,resolvedAgain:m.getNetConnectedToId(oldAnchor?.fixedNetId),cec:m.getNetConnectedToId("source_net_123"),aliasOwners:oldAnchor?m.getIdsConnectedToNet(m.getNetConnectedToId(oldAnchor.fixedNetId)).slice(0,17):[]}))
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
const hd=s.highDensityRouteSolver
if(hd){
 const node=hd.nodePortPoints?.find(n=>s.error?.includes(n.capacityMeshNodeId+"."))
 if(node)inspect(node,srj.minTraceWidth)
 let pp; try {pp=hd.getConstructorParams?.()?.[0]} catch {}
 for(const n of pp?.nodePortPoints??[])if(s.error?.includes(n.capacityMeshNodeId+"."))inspect(n,srj.minTraceWidth)
 console.log("HD_RESULT",JSON.stringify({error:s.error,solved:s.solved,active:hd.activeSubSolver?.getSolverName(),failed:hd.failedSolvers?.map(v=>v.getSolverName())}))
}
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
