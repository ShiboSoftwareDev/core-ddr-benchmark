import {readdirSync,readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import { AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline } from "@tscircuit/capacity-autorouter"
const read=name=>JSON.parse(gunzipSync(readFileSync("fresh/"+name)).toString())
const srj=readdirSync("fresh").filter(n=>n.startsWith("phase-")&&n.endsWith("-input.json.gz")).map(read).find(p=>p.buses?.length===18 && p.connections.length===50)
if(!srj)throw Error("DDR handoff was absent")
console.log("PLATED_PAD_TRACES",(srj.traces??[]).flatMap(t=>t.route.some(p=>p.route_type==="through_obstacle")?[{id:t.pcb_trace_id,points:t.route.filter(p=>p.route_type==="through_obstacle")}]:[]))
mkdirSync("capture",{recursive:true}); const p=new Pipeline(srj)
let prev
while(!p.solved&&!p.failed){
 if(prev!==p.getCurrentPhase()){prev=p.getCurrentPhase();console.log("STAGE",prev,p.iterations);writeFileSync("capture/current-phase.json",JSON.stringify({phase:prev,iterations:p.iterations}))}
 p.step()
 const stage=p.lengthMatchingPostProcessingSolver
 const matcher=stage?.routedBusMatcher?.solver
 if(!matcher)continue
 const params=matcher.getConstructorParams()
 mkdirSync("capture",{recursive:true})
 writeFileSync("capture/length-matcher-input.json.gz",gzipSync(JSON.stringify(params)))
 const names=srj.connections.map(c=>[c.name,c.name])
 writeFileSync("capture/source-nets.json",JSON.stringify(names))
 console.log("STORAGE_HANDOFF",params[0].routedTraces.length,params[0].input.traces?.length,params[0].input.buses?.length)
 break
}
if(!readdirSync("capture").includes("length-matcher-input.json.gz"))throw Error(p.error??"No matcher handoff")
