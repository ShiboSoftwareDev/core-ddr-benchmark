import {mkdirSync,readFileSync,readdirSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "@tscircuit/capacity-autorouter"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import {length} from "../bus-solver/lib/geometry"
import {getCopperLayerNames} from "../bus-solver/node_modules/@tscircuit/fanout-solver"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const inputs=readdirSync("fresh").filter(n=>/^phase-\d+-input/.test(n)).toSorted((a,b)=>+a.split("-")[1]-+b.split("-")[1]).map(n=>read("fresh/"+n))
const input=inputs.at(-1),memory=inputs.find(s=>s.buses?.some(b=>b.maxLengthSkew!==undefined))
const circuit=read("fresh/circuit.json.gz"),names=new Map(circuit.filter(e=>e.type==="source_net").map(x=>[x.source_net_id,x.name]))
const timed=new Set(memory.buses.filter(b=>b.termination?.type!=="plane").flatMap(b=>[...b.connectionNames,...b.lengthMatchToConnectionNames??[]]))
const p=new Pipeline(input),map=p.connMap,id=n=>map.getNetConnectedToId(n)??n
const stack=getCopperLayerNames(input.layerCount)
const normalized=t=>({...t,connection_name:id(t.connection_name),route:t.route.map(r=>r.route_type==="via"?{...r,layers:stack}:r)})
const obstacles=input.obstacles.map(o=>({...o,connectedTo:[...new Set([...o.connectedTo,...o.connectedTo.map(id)])]}))
const base=new Map(input.traces.map(t=>[t.pcb_trace_id,t]))
const changes=read("proposed/generated-processor.json.gz")
const original=new Map(base)
for(const change of changes){
 const name=change.__replaces_pcb_trace_id??change.pcb_trace_id
 if(base.has(name)&&process.env.MODE==="timed-only"&&!timed.has(base.get(name).connection_name))base.set(name,change)
}
const newly=changes.filter(t=>!original.has(t.__replaces_pcb_trace_id??t.pcb_trace_id))
const board={...input,obstacles,connections:input.connections.map(c=>({...c,name:id(c.name)})),traces:[...base.values()].map(normalized),buses:[]}
const copper=new RoutedBusCopper(board,board.traces)
const changedImportant=Array.from(base).filter(([k,v])=>original.get(k)!==v)
console.log("PROPOSED_ORDINARY",JSON.stringify({base:base.size,timed:timed.size,new:newly.length,retainedEdits:changedImportant.length}))
const fixed=board.traces,conflicts=t=>copper.conflicts(t,fixed).map(n=>n.pcb_trace_id)
const plans=newly.map(t=>({original:t,trial:normalized(t)}))
const known=plans.map(p=>p.trial)
const missing=new Set()
const accepted=[]
for(const plan of plans){
 const t=plan.trial,same=known.filter(n=>n!==t)
 const blocked=conflicts(t),peers=copper.conflicts(t,same).map(n=>n.pcb_trace_id)
 if(blocked.length||peers.length)missing.add(plan);else accepted.push(plan)
 console.log("NATIVE_PROPOSAL_COPPER",JSON.stringify({name:names.get(plan.original.connection_name),id:t.pcb_trace_id,fixed:blocked,peers}))
}
const counts={before:missing.size,after:0,skipped:[]}
for(const plan of missing){
 const {original,trial}=plan,all=[...fixed,...accepted.map(a=>a.trial)]
 const raw=input.connections.find(c=>c.name===original.connection_name)??input.connections.find(c=>id(c.name)===trial.connection_name)
 const [a,b]=[trial.route[0],trial.route.at(-1)]
 const end=(a)=>{const pt=raw?.pointsToConnect.find(p=>Math.hypot(a.x-p.x,a.y-p.y)<1e-6);return {...pt,x:a.x,y:a.y,layer:a.layer??a.to_layer??a.from_layer}}
 const [from,to]=[end(a),end(b)],connection={...raw,name:trial.connection_name,pointsToConnect:[from,to]}
 const checker=new RoutedBusCopper({...board,connections:[connection],traces:all},all)
 const mm=length(trial.route),w={connection,trace:trial,from,to,initialMm:mm,minMm:0,maxMm:Infinity,targetMm:mm,allowedLayers:stack}
 let solved
 for(const scale of [1,1.4])for(const refine of [false,true]){
    if(solved)break
    solved=checker.plan({...w,targetMm:mm*scale},{trace:trial,obstacles:all,refine})
 }
 console.log("REPAIR_ORDINARY_ON_ORIGINAL",JSON.stringify({name:names.get(original.connection_name),id:trial.pcb_trace_id,ok:!!solved}))
 if(solved)accepted.push({original,trial:solved});else {counts.after++;counts.skipped.push(original.pcb_trace_id)}
}
const restored=accepted.map(({original,trial})=>({...original,route:trial.route}))
mkdirSync("result",{recursive:true})
writeFileSync("result/generated-processor.json.gz",gzipSync(JSON.stringify([...changedImportant.map(([k,t])=>t),...restored])))
writeFileSync("result/after.json.gz",gzipSync(JSON.stringify([...base.values(),...restored])))
writeFileSync("result/restored.json",JSON.stringify(counts))
console.log("RESTORED_ORDINARY",JSON.stringify({...counts,original:plans.length,passed:restored.length}))
