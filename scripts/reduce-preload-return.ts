import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const input=read("../fresh/phase-3-input.json.gz")
const copper=read("../checkpoint/accepted.json.gz")
const folded=copper.find(t=>t.pcb_trace_id==="source_net_134_0")
console.log("REPEATED_NET_GEOMETRY",JSON.stringify({owner:folded.connection_name,points:folded.route.map(p=>[p.x,p.y,p.layer??p.from_layer,p.route_type])}))
mkdirSync("../calculated",{recursive:true})
const seed={...input,connections:[input.connections.find(c=>c.name==="source_net_163")??input.connections.at(-1)],traces:copper}
function probe(srj){
  let p
  try{
    p=new Pipeline(structuredClone(srj),{cacheProvider:null})
    while(!p.solved&&!p.failed&&p.getCurrentPhase()!=="uniformPortDistributionSolver")p.step()
    return {blocked:false,state:p.getCurrentPhase(),error:p.error,nodes:p.portPointPathingSolver?.solved?p.portPointPathingSolver.getOutput().nodesWithPortPoints.length:0}
  }catch(e){return {blocked:String(e).includes("is not a single ordered path"),error:String(e),state:p?.getCurrentPhase()}}
}
const raw=probe(seed);console.log("MAIN_REPRO",JSON.stringify(raw))
const save=srj=>writeFileSync("../calculated/minimal-input.json.gz",gzipSync(JSON.stringify(srj)))
if(process.env.MODE==="simple-runs"){
 if(raw.blocked)throw Error("Still cannot reconstruct the saved route")
 const p=new Pipeline(seed,{cacheProvider:null})
 try{p.solve()}catch(e){console.log("OTHER_ISSUE",String(e))}
 console.log("AFTER_ROUTING",JSON.stringify({solved:p.solved,error:p.error,stage:p.getCurrentPhase(),traces:p.solved?p.getOutputSimpleRouteJson().traces.length:null}))
 process.exit(0)
}
if(!raw.blocked)throw Error("This case no longer fails on main")
let sample=seed
for(const stage of [{...sample,traces:[folded]}, {...sample,traces:copper.filter(t=>t.connection_name===folded.connection_name)}]){
 if(probe(stage).blocked){sample=stage;break}
}
save(sample)
function reduce(key){
 let block=Math.max(1,Math.ceil(sample[key].length/2))
 while(block>=1){
   let i=0
   while(i<sample[key].length){
     const next={...sample,[key]:[...sample[key].slice(0,i),...sample[key].slice(i+block)]}
     if(next[key].length&& probe(next).blocked){sample=next;save(sample);console.log("REDUCE",key,sample[key].length,block)}
     else i+=block
   }
   if(block===1)break
   block=Math.max(1,Math.floor(block/2))
 }
}
reduce("traces")
reduce("obstacles")
console.log("REDUCED_FOLDED_PRELOAD",JSON.stringify({obstacles:sample.obstacles.length,traces:sample.traces.length,active:sample.connections.length}))
