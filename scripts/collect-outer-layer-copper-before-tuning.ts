import {readFileSync,writeFileSync,readdirSync,mkdirSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "@tscircuit/capacity-autorouter"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const s=readdirSync("fresh").filter(n=>/phase-.*-input/.test(n)).map(n=>read("fresh/"+n)).find(i=>i.buses?.some(b=>b.termination?.type==="plane")&&i.buses?.some(b=>b.minLength!==undefined||b.maxLength!==undefined))
const mode=process.env.COPPER
const matched=read("height/input.json.gz")
if(mode==="all-plane-pads")s.traces=matched.traces
const ddr=s.buses.filter(b=>b.termination?.type!=="plane"),names=new Set(ddr.flatMap(b=>[...b.connectionNames,...b.lengthMatchToConnectionNames??[]]))
const mem={...s,buses:ddr,connections:s.connections.filter(c=>names.has(c.name))}
const outer=z=>["top","bottom"].includes(z)
{
 mem.layerCount=2;mem.obstacles=mem.obstacles.map(o=>({...o,layers:o.layers.filter(outer)})).filter(o=>o.layers.length)
 mem.traces=mem.traces.map(t=>({...t,route:t.route.map((p,i,ps)=>{
 if(p.route_type==="via")return {...p,from_layer:outer(p.from_layer)?p.from_layer:"bottom",to_layer:outer(p.to_layer)?p.to_layer:"bottom",layers:["top","bottom"]}
 if(!outer(p.layer)&&(i!==ps.length-1||Math.hypot(p.x-ps[i-1].x,p.y-ps[i-1].y)>1e-6))throw Error("A prior wire uses a physical inner layer")
 return {...p,layer:outer(p.layer)?p.layer:"bottom"}
 })}))
 mem.buses=mem.buses.map(b=>({...b,allowedLayers:["top","bottom"]}))
}
if(mode==="without-plane-strips")mem.obstacles=mem.obstacles.filter(o=>!o.isCopperPour)
console.log("INPUT_SIGNAL_LAYERS",mode,JSON.stringify({connections:mem.connections.length,fixed:mem.traces.length,allowed:mem.buses.map(b=>b.allowedLayers),obstacles:mem.obstacles.length,plane:s.obstacles.filter(o=>o.isCopperPour).length}))
mkdirSync("profile",{recursive:true})
const p=new Pipeline(mem),records=[];let last="",seen=0
const log=()=>{
 const phase=p.getCurrentPhase(),q=p[phase]??p.activeSubSolver,sub=q?.activeSubSolver
 const row={phase,steps:p.iterations,child:q?.constructor?.name,childSteps:q?.iterations,childMax:q?.MAX_ITERATIONS,detail:q?.error,sub:sub?.constructor?.name,progress:q?.progress}
 if(phase!==last||p.iterations-seen>=20000||p.failed){console.log("P9_STAGE",JSON.stringify(row));records.push(row);last=phase;seen=p.iterations;writeFileSync("profile/stages.json",JSON.stringify(records,null,2))}
}
while(!p.failed&&!p.solved){
 log()
 if(p.getCurrentPhase()==="lengthMatchingPostProcessingSolver"&&!p.lengthMatchingPostProcessingSolver){
 const routedTraces=p.getNewTracesBeforePowerExpansion()
 if(routedTraces.length!==52)throw Error("Incomplete DDR topology: "+routedTraces.length)
 writeFileSync("profile/initial-matched-problem.json.gz",gzipSync(JSON.stringify({input:mem,routedTraces})))
 console.log("GEOMETRIC_DDR_CARRIERS",routedTraces.length,"layers",JSON.stringify([...new Set(routedTraces.flatMap(t=>t.route.filter(p=>p.route_type==="wire").map(p=>p.layer)))]));break
 }
 const inner=p.lengthMatchingPostProcessingSolver?.routedBusMatcher?.solver
 if(inner){const problem=inner.getConstructorParams()[0];writeFileSync("profile/initial-matched-problem.json.gz",gzipSync(JSON.stringify(problem)));console.log("GEOMETRIC_DDR_CARRIERS",problem.routedTraces.length);break}
 p.step()
}
log();if(p.solved)writeFileSync("profile/routed.json.gz",gzipSync(JSON.stringify(p.getOutputSimpleRouteJson())))
console.log("NATIVE_ROUTING_OUTCOME",mode,p.getCurrentPhase(),p.solved,p.failed,p.error)
