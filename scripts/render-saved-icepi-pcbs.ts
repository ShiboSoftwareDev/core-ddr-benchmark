import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { convertCircuitJsonToPcbSvg } from "circuit-to-svg"

const read = (p: string) => JSON.parse(gunzipSync(readFileSync(p)).toString())
const directory = "snapshots/icepi-cm0-status"
mkdirSync(directory, { recursive: true })

function draw(file, circuit) {
  if (circuit.filter(e=>e.type==="pcb_component").length!==280) throw Error("Incomplete placement")
  const svg=convertCircuitJsonToPcbSvg(circuit,{width:1200,height:800,matchBoardAspectRatio:true,shouldDrawRatsNest:false,showDebugObjects:false,showFabricationNotes:false})
  if (!svg.includes("<svg")||!svg.includes("</svg>")) throw Error("Incomplete drawing")
  const compact=svg.replace(/\b(d|points)="([^"]+)"/g, (_,key,coords) => key+'="'+coords.replace(/-?\d+\.\d{5,}(?:e[+-]?\d+)?/gi,v=>String(Number(Number(v).toFixed(4))))+'"')
  writeFileSync(directory+"/"+file,compact)
  console.log("PCB_SVG",file,compact.length)
}

for(const [folder,file] of [["direct","tsx-wireless-stop.svg"],["latest-direct","tsx-ddr-stop.svg"]]){
  const circuit=read(folder+"/circuit.json.gz")
  const net=circuit.find(e=>e.type==="source_net"&&e.source_net_id==="source_net_99")
  const label=read("circuits/icepi-sbc.json.gz").nets.find(n=>n.selectorName===net?.name)?.name
  console.log("SAVED_TSX",folder,readFileSync(folder+"/summary.json","utf8"),"wireless net",label)
  draw(file,circuit)
}
const original=read("placement/circuit.json.gz")
const board=original.find(e=>e.type==="pcb_board")
const view=original.filter(e=>!["pcb_trace","pcb_via","pcb_copper_pour"].includes(e.type))
const {traces,fills}=read("saved-copper.json.gz")
const vias=new Map()
for(const t of traces){
  view.push({...t,subcircuit_id:board.subcircuit_id})
  for(const p of t.route){
    if(p.route_type!=="via")continue
    const key=p.x.toFixed(6)+"/"+p.y.toFixed(6)
    if(!vias.has(key))vias.set(key,{type:"pcb_via",pcb_via_id:"status-via-"+vias.size,pcb_trace_id:t.pcb_trace_id,x:p.x,y:p.y,outer_diameter:p.via_diameter??0.45,hole_diameter:p.via_hole_diameter??0.2,layers:["top","inner1","inner2","bottom"],subcircuit_id:board.subcircuit_id})
  }
}
view.push(...vias.values())
for(const [i,p] of fills.entries())view.push({type:"pcb_copper_pour",pcb_copper_pour_id:"status-fill-"+i,shape:"polygon",subcircuit_id:board.subcircuit_id,...p})
draw("staged-routing-207-of-230.svg",view)
