import {mkdirSync,readFileSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"
const read=p=>JSON.parse(gunzipSync(readFileSync("../"+p)).toString())
const board=read("fresh/phase-5-input.json.gz"),rows=read("prepared/remaining.json.gz")
let copper=read("solved-storage/after.json.gz")
const fixed=new Map(copper.filter(t=>t.isFixed).map(t=>[t.pcb_trace_id,JSON.stringify(t.route)]))
if(fixed.size!==52){const ddr=read("fresh/phase-2-output.json.gz"),ddrIds=new Set(ddr.traces.filter(t=>!t.pcb_trace_id.startsWith("fanout:")).map(t=>t.pcb_trace_id));for(const t of copper)if(ddrIds.has(t.pcb_trace_id)){t.isFixed=true;fixed.set(t.pcb_trace_id,JSON.stringify(t.route))}}
if(fixed.size!==52)throw Error("Completed timing paths missing "+fixed.size)
let order=["Peripheral signals","Oscillators","Audio","Ethernet","USB","Wireless","HDMI","GPIO","Control signals","Supply"]
if(process.env.ORDER==="processor-first")order=["HDMI","GPIO","Control signals","Wireless","USB","Ethernet","Oscillators","Audio","Peripheral signals","Supply"]
if(process.env.ORDER==="power-first")order=["Supply","Control signals","HDMI","GPIO","Wireless","USB","Ethernet","Oscillators","Audio","Peripheral signals"]
mkdirSync("../calculated",{recursive:true})
const report=[],left=[],solved=new Set()
const save=(name,data)=>writeFileSync("../calculated/"+name+".json.gz",gzipSync(JSON.stringify(data)))
const started=Date.now()
function attempt(group){
 const now=Date.now();let p,exception
 try {
  const conns=group.map(g=>g.conn)
  p=new Pipeline({...board,connections:conns,traces:copper,buses:[]})
  const budget=group.length===1?115:group[0].group==="Supply"?150:110
  while(!p.failed&&!p.solved&&Date.now()-now<budget*1000)p.step()
  if(p.solved){
    const next=p.getOutputSimpleRouteJson().traces
    const ids=new Map(next.map(t=>[t.pcb_trace_id,t]))
    for(const [id,geo] of fixed)if(JSON.stringify(ids.get(id)?.route)!==geo)throw Error("Timed copper changed "+id)
    copper=next
    for(const r of group)solved.add(r.conn.name)
    save("accepted",copper)
  }
 }catch(e){exception=String(e)}
 const ok=Boolean(p?.solved&&!exception)
 const row={group:group[0].group,names:group.map(g=>g.name),ok,remaining:rows.length-solved.size,stage:p?.getCurrentPhase(),viaMode:p?.protectVias,error:exception??p?.error,seconds:Math.round((Date.now()-now)/1000),traces:copper.length}
 report.push(row);console.log("PHYSICAL_BOARD_COHORT",JSON.stringify(row).slice(0,1450))
 writeFileSync("../calculated/report.json",JSON.stringify(report))
 return ok
}
for(const name of order){
 const next=rows.filter(g=>g.group===name)
 if(!next.length)continue
 if(name==="Supply"){
   for(const r of next.toSorted((a,b)=>a.conn.pointsToConnect.length-b.conn.pointsToConnect.length))if(!attempt([r]))left.push([r])
 }else if(!attempt(next))left.push(next)
}
const remaining=left.toSorted((a,b)=>b.length-a.length)
while(remaining.length && Date.now()-started<100*60e3){
 const next=remaining.shift()
 if(next.length===1)continue
 const mid=Math.ceil(next.length/2)
 for(const half of [next.slice(0,mid),next.slice(mid)]){
  if(!attempt(half)&&half.length>1)remaining.push(half)
 }
}
console.log("FINISHED_PHYSICAL_BOARD_COHORT",JSON.stringify({solved:solved.size,total:rows.length,open:rows.filter(r=>!solved.has(r.conn.name)).map(r=>r.name),traces:copper.length}))
