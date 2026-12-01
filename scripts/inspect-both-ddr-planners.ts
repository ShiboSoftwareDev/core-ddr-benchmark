import {readFileSync,writeFileSync,readdirSync,mkdirSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "@tscircuit/capacity-autorouter"
const srj=readdirSync("fresh").filter(p=>p.endsWith("input.json.gz")).map(p=>JSON.parse(gunzipSync(readFileSync("fresh/"+p)).toString())).find(s=>s.connections.length===50 && s.buses?.length===18)
if(process.env.MODE==="independent-controller")srj.traces=[]
const p=new Pipeline(srj)
mkdirSync("inspected",{recursive:true})
const save=(name,data)=>writeFileSync("inspected/"+name+".json.gz",gzipSync(JSON.stringify(data)))
let previous="",sample=0,first=new Set()
const before=performance.now()
while(!p.solved&&!p.failed){
 const q=p.matchedBusRoutingSolver,a=p.lengthMatchingPostProcessingSolver?.routedBusMatcher?.solver,b=q?.lengthMatchingPostProcessingSolver?.routedBusMatcher?.solver
 const state=[p.getCurrentPhase(),q?.getCurrentPhase(),a?.iterations,b?.iterations].join(":")
 if(state!==previous||Date.now()-sample>20000){
   console.log("LIVE_BUS_STAGE",Math.round((performance.now()-before)/1000),state,p.iterations,q?.iterations)
   previous=state;sample=Date.now()
 }
 for(const [label,o] of [["actual",a],["independent",b]])if(o&&!first.has(label)){
   first.add(label)
   const problem=o.getConstructorParams()[0];save(label+"-input",problem)
   const hasMatched=!!problem.matchedTraces?.length
   console.log("GENERATED_BUS_CHOICES",label,problem.routedTraces.length,hasMatched?problem.matchedTraces.length:0,o.routes.filter((r,i)=>r!==problem.routedTraces[i]).length)
 }
 p.step()
}
console.log("LIVE_FINAL",p.solved,p.error)
if(p.solved)save("routed",p.getOutputSimpleRouteJson())
