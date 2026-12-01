import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"
import {getPcbTraceSelfShortLocation} from "@tscircuit/checks"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const srj=read("../fresh/phase-3-input.json.gz"),circuit=read("../fresh/circuit.json.gz")
const labels=new Map(circuit.filter(t=>t.type==="source_net").map(t=>[t.name,t.source_net_id]))
const accepted=JSON.parse(readFileSync("../checkpoint/report.json","utf8")).filter(r=>r.solved)
const interesting="source_net_134",traceId=interesting+"_0"
const identity=[...labels].find(([,id])=>id===interesting)
console.log("TARGET",identity)
mkdirSync("../calculated",{recursive:true})
const save=(p,v)=>writeFileSync("../calculated/"+p+".json.gz",gzipSync(JSON.stringify(v)))
function inspect(t){
 if(!t)return
 const route=t.route.map(p=>p.route_type==="via"?{...p,outer_diameter:p.via_diameter??srj.minViaPadDiameter,layers:["top","inner1","inner2","bottom"]}:p)
 let overlap=0
 for(let i=1;i<route.length;i++)for(let j=1;j<i-1;j++){
   const a=route[i-1],b=route[i],c=route[j-1],d=route[j]
   if(![a,b,c,d].every(p=>p.route_type==="wire" && p.layer===a.layer))continue
   const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
   if(len<1e-6)continue
   const cross=p=>Math.abs((p.x-a.x)*dy-(p.y-a.y)*dx)/len
   if(cross(c)>1e-6||cross(d)>1e-6)continue
   const pc=((c.x-a.x)*dx+(c.y-a.y)*dy)/len,pd=((d.x-a.x)*dx+(d.y-a.y)*dy)/len
   overlap+=Math.max(0,Math.min(len,Math.max(pc,pd))-Math.max(0,Math.min(pc,pd)))
 }
 return {points:route.length,short:getPcbTraceSelfShortLocation(route),overlap,mm:route.reduce((mm,p,i)=>i?mm+Math.hypot(p.x-route[i-1].x,p.y-route[i-1].y):mm,0)}
}
let copper=srj.traces
console.log("INPUT_GEOMETRY",inspect(copper.find(t=>t.pcb_trace_id===traceId)))
for(const entry of accepted){
 const ids=new Set(entry.names.map(n=>labels.get(n)??n))
 const input={...srj,traces:copper,connections:srj.connections.filter(c=>ids.has(c.name)).toSorted((a,b)=>entry.names.indexOf([...labels].find(n=>n[1]===a.name)?.[0])-entry.names.indexOf([...labels].find(n=>n[1]===b.name)?.[0]))}
 console.log("BEGIN_GROUP",entry.group,input.connections.map(c=>c.name))
 const p=new Pipeline(input)
 let previous="",signature="",stage=""
 while(!p.failed&&!p.solved){
   stage=p.getCurrentPhase()
   p.step()
   if(stage===p.getCurrentPhase()&&!p.solved)continue
   let t
   try{t=p.getUpdatedPreloadedTraces()?.find(t=>t.pcb_trace_id===traceId)}catch{}
   try{t??=p.getNewTracesBeforePowerExpansion()?.find(t=>t.connection_name===interesting)}catch{}
   if(!t)continue
   const status=inspect(t)
   const key=JSON.stringify(status)
   if(key===signature)continue
   signature=key
   console.log("GEOMETRY_AT_STAGE",entry.group,stage,JSON.stringify(status))
   save("route-"+entry.group+"-"+stage,t)
 }
 if(!p.solved){console.log("GROUP_FAILURE",p.getCurrentPhase(),p.error);break}
 const after=p.getOutputSimpleRouteJson().traces
 const t=after.find(t=>t.pcb_trace_id===traceId)
 const status=inspect(t)
 console.log("END_GROUP",entry.group,JSON.stringify(status??null))
 if(status?.short||status?.overlap>1e-6){save("first-input",input);save("loop",t);break}
 copper=after
}
