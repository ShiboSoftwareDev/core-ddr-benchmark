import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"
import {convertHdRouteToSimplifiedRoute} from "../lib/utils/convertHdRouteToSimplifiedRoute"
import * as checks from "@tscircuit/checks"
const srj=JSON.parse(gunzipSync(readFileSync("../fresh/first-input.json.gz")).toString())
const traceId="source_net_134_0"
mkdirSync("../calculated",{recursive:true})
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
 return {points:route.length,short:checks.getPcbTraceSelfShortLocation?.(route)??null,overlap,mm:route.reduce((mm,p,i)=>i?mm+Math.hypot(p.x-route[i-1].x,p.y-route[i-1].y):mm,0)}
}

const p=new Pipeline(srj)
let prior,signature
const seen=new Set()
globalThis.inspectNativeTrial=(routes,source)=>{
 const joint=p.pipeline9JointDrcRepairSolver
 const names=new Set(joint?.movablePreloadedSections?.filter(s=>s.originalTrace.pcb_trace_id===traceId).map(s=>s.syntheticConnectionName)??[])
 for(const route of routes??[]){
  if(!names.has(route.connectionName))continue
  const points=route.route,overlaps=[]
  for(let i=1;i<points.length;i++)for(let j=1;j<i-1;j++){
   const a=points[i-1],b=points[i],c=points[j-1],d=points[j]
   if(a.z!==b.z||a.z!==c.z||a.z!==d.z)continue
   const dx=b.x-a.x,dy=b.y-a.y,span=Math.hypot(dx,dy)
   if(span<1e-6)continue
   const cross=q=>Math.abs((q.x-a.x)*dy-(q.y-a.y)*dx)/span
   if(cross(c)>1e-6||cross(d)>1e-6)continue
   const projection=q=>((q.x-a.x)*dx+(q.y-a.y)*dy)/span
   const lo=Math.min(projection(c),projection(d)),hi=Math.max(projection(c),projection(d))
   const mm=Math.min(span,hi)-Math.max(0,lo)
   if(mm>1e-5)overlaps.push({i,j,mm,vertices:[a,b,c,d]})
  }
  if(overlaps.length&&!seen.has(source)){seen.add(source);console.log("FIRST_INVALID_REPAIR_CANDIDATE",source,JSON.stringify({name:route.connectionName,overlaps}).slice(0,4200))}
 }
}
const compare=(joint,tag)=>{
 const selected=joint.movablePreloadedSections?.filter(s=>s.originalTrace.pcb_trace_id===traceId)??[]
 if(!selected.length){console.log("NO_MOVABLE_TARGET",tag);return}
 const samples={}
 for(const section of selected){
  const name=section.syntheticConnectionName
  const extract=(route)=>{
   if(!route)return
   const t={route:convertHdRouteToSimplifiedRoute(route,joint.params.layerCount,{defaultViaHoleDiameter:joint.params.defaultViaHoleDiameter,obstacles:joint.params.obstacles,connMap:joint.params.connMap})}
   const r=inspect(t)
   if(r.overlap>1e-7)writeFileSync("../calculated/"+name+"-"+tag+".json.gz",gzipSync(JSON.stringify({section,route,t})))
   return r
  }
  samples[name]={original:inspect(section.originalTrace),range:[section.originalRoutePositionStart,section.originalRoutePositionEnd],before:extract(section.hdRoute)}
  const get=(key,source)=>{
   try {const r=source()?.find(r=>r.connectionName===name)
    if(r)samples[name][key]=extract(r)
   }catch{}
  }
  get("combined",()=>joint.combinedOutput)
  get("candidate",()=>joint.initialBoundedRepairCandidate)
  get("projection",()=>joint.clearanceProjectionSolver?.getOutput())
  get("region",()=>joint.initialBoundedRegionalRepairSolver?.getResult()?.routes)
  get("exact",()=>joint.exactRepairSolver?.getOutput())
  get("regionalFinal",()=>joint.boundedRegionalRepairSolver?.getResult()?.routes)
  get("selection",()=>joint.repairResultSelectionSolver?.getOutput())
  get("beforeContact",()=>joint.traceContactRepairSolver?.inputHdRoutes)
 }
 let rebuilt
 try{rebuilt=inspect(joint.getUpdatedPreloadedTraces().find(t=>t.pcb_trace_id===traceId))}catch{}
 const key=JSON.stringify({samples,rebuilt})
 if(signature!==key){console.log("INNER_COPPER_CHANGE",tag,key);signature=key}
}
while(!p.failed&&!p.solved){
 const joint=p.pipeline9JointDrcRepairSolver
 if(joint){
  const tag=joint.getCurrentPhase()+"-"+(joint.activeSubSolver?.getSolverName?.()??"idle")
  if(tag!==prior){compare(joint,tag);prior=tag}
 }
 p.step()
}
if(p.pipeline9JointDrcRepairSolver)compare(p.pipeline9JointDrcRepairSolver,"completed")
console.log("ACTUAL_PIPELINE_RESULT",p.solved,p.error)
