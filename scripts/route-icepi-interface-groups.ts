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
const order=["oscillators","audio","ethernet","USB","wireless","HDMI","GPIO","power-and-control"]
let copper=input.traces
const report=[]
mkdirSync("../calculated",{recursive:true})
for(const group of order){
 const connections=input.connections.filter(c=>physical(names.get(c.name)??c.name)===group)
 if(!connections.length)continue
 let s
 try{
  const srj={...input,connections,traces:process.env.MODE==="sequential"?copper:input.traces}
  s=new AutoroutingPipelineSolver9_PreloadedTraceGraph(srj)
  s.solve()
  const traces=s.solved?s.getOutputSimpleRouteJson().traces:[]
  if(s.solved){
    writeFileSync("../calculated/"+group+".json.gz",gzipSync(JSON.stringify(traces)))
    if(process.env.MODE==="sequential")copper=traces
  }
  report.push({group,nets:connections.length,preload:srj.traces.length,solved:s.solved,stage:s.getCurrentPhase(),error:s.error,traces:traces.length})
 }catch(error){report.push({group,nets:connections.length,error:String(error)})}
 console.log("INTERFACE_RESULT",JSON.stringify(report.at(-1)))
 writeFileSync("../calculated/report.json",JSON.stringify(report,null,2))
}
