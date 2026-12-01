import {mkdirSync,writeFileSync,readFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/AutoroutingPipelineSolver9_PreloadedTraceGraph"
const read=name=>JSON.parse(gunzipSync(readFileSync("../fresh/"+name+".json.gz")).toString())
const input=read("phase-3-input"),circuit=read("circuit")
const names=new Map(circuit.filter(e=>e.type==="source_net").map(e=>[e.source_net_id,e.name]))
const physical=name=>{
 if(/GPDI/.test(name))return "HDMI"
 if(/GPIO/.test(name))return "GPIO"
 if(/USB_/.test(name))return "USB"
 if(/SDIO_|BT_|WL_|WIFI_/.test(name))return "wireless"
 if(/EPHY/.test(name))return "ethernet"
 if(/X24M|X32K/.test(name))return "oscillators"
 if(/AUDIO/.test(name))return "audio"
 return "power-and-control"
}
const size=c=>Math.max(...c.pointsToConnect.flatMap(a=>c.pointsToConnect.map(b=>Math.hypot(a.x-b.x,a.y-b.y))))
const density=c=>c.pointsToConnect.reduce((sum,p)=>sum+input.obstacles.filter(o=>Math.hypot(o.center.x-p.x,o.center.y-p.y)<1).length,0)/c.pointsToConnect.length
const order=false?["power-and-control","HDMI","GPIO","wireless","USB","ethernet","oscillators","audio"]:["oscillators","audio","ethernet","USB","wireless","HDMI","GPIO","power-and-control"]
let copper=JSON.parse(gunzipSync(readFileSync("../checkpoint/accepted.json.gz")).toString())
const previous=JSON.parse(readFileSync("../checkpoint/report.json","utf8"))
const previousNames = new Set(previous.filter(r=>r.solved).flatMap(r=>r.names))
let stopped=false

const report=[],solvedNets=new Set(),failed=[]
mkdirSync("../calculated",{recursive:true})
function route(connections,group,depth=0){
 if(stopped)return
 let s
 try{
  const srj={...input,connections,traces:copper}
  console.log("INPUT_COUNTS",connections.length,copper.length,copper.filter(t=>t.isFixed).length)
  s=new AutoroutingPipelineSolver9_PreloadedTraceGraph(srj)
  // Stop the diagnostic trial when splitting the electrical cohort is cheaper than a global repair.
  const started=Date.now()
  while(!s.solved&&!s.failed&&Date.now()-started<(connections.length===1?95000:65000))s.step()
  if(s.solved){
   copper=s.getOutputSimpleRouteJson().traces
   for(const c of connections)solvedNets.add(c.name)
   writeFileSync("../calculated/accepted.json.gz",gzipSync(JSON.stringify(copper)))
  }
  report.push({group,nets:connections.length,remaining:input.connections.length-solvedNets.size,stage:s.getCurrentPhase(),solved:s.solved,error:s.error,ms:Date.now()-started,names:connections.map(c=>names.get(c.name)??c.name)})
 }catch(error){ console.log("ACTUAL_EXCEPTION",error.stack?.split("\n").slice(0,10).join("\n")); report.push({group,nets:connections.length,error:String(error),names:connections.map(c=>names.get(c.name)??c.name)});if(process.env.MODE==="observed"||String(error).includes("single ordered path"))stopped=true }
 console.log("INTERFACE_RESULT",JSON.stringify(report.at(-1)).slice(0,1350))
 writeFileSync("../calculated/report.json",JSON.stringify(report))
 if(s?.solved)return
 if(connections.length===1){failed.push(connections[0]);return}
 const mid=Math.ceil(connections.length/2)
 route(connections.slice(0,mid),group,depth+1);route(connections.slice(mid),group,depth+1)
}
for(const group of order){
 const conns=input.connections.filter(c=>!previousNames.has(names.get(c.name)??c.name)&&physical(names.get(c.name)??c.name)===group)
 const sorted=conns.toSorted((a,b)=>process.env.MODE==="dense-first"?density(b)-density(a)||size(a)-size(b):size(a)-size(b))
 if(sorted.length)route(sorted,group)
}
console.log("NATIVE_PROCESSOR_TOTAL",JSON.stringify({count:solvedNets.size,input:input.connections.length,failed:failed.map(c=>names.get(c.name)??c.name),copper:copper.length}))
