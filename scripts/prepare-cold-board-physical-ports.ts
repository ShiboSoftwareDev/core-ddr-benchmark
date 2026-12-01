import {readFileSync,writeFileSync,readdirSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {getFullConnectivityMapFromCircuitJson} from "circuit-json-to-connectivity-map"
import {getCopperPourConnectivity} from "../lib/copper-pour-connectivity/get-copper-pour-connectivity"
const read=p=>JSON.parse(gunzipSync(readFileSync("../"+p)).toString())
const write=(p,j)=>writeFileSync("../"+p,gzipSync(JSON.stringify(j)))
const fs=readdirSync("../fresh").filter(p=>/^phase-\d+-input/.test(p)).toSorted((a,b)=>+b.split("-")[1]-+a.split("-")[1])
const board=read("fresh/"+fs[0]),originalElements=read("fresh/circuit.json.gz"),raw=originalElements.filter(e=>e.type!=="pcb_trace"&&e.type!=="pcb_via")
const source=read("source-ids/circuit.json.gz"),byName=new Map(raw.filter(n=>n.type==="source_net").map(n=>[n.name,n.source_net_id])),priorNames=new Map(source.filter(n=>n.type==="source_net").map(n=>[n.source_net_id,n.name]))
const rows=read("prepared/remaining.json.gz")
const produced=read("fresh/automatic-escapes.json.gz")
for(const conn of board.connections){const label=raw.find(n=>n.type==="source_net"&&n.source_net_id===conn.name)?.name;rows.push({name:label,group:"Storage",conn})}
const stack=["top","inner1","inner2","bottom"],extraEdges=[]
for(const t of [...board.traces,...produced]){
 raw.push(t);extraEdges.push([t.connection_name,t.pcb_trace_id])
 let i=0
 for(const p of t.route.filter(p=>p.route_type==="via")){
  const pcb_via_id=t.pcb_trace_id+"-through-"+i++
  raw.push({type:"pcb_via",pcb_via_id,x:p.x,y:p.y,layers:stack,outer_diameter:p.via_diameter,hole_diameter:p.via_hole_diameter,pcb_trace_id:t.pcb_trace_id})
  extraEdges.push([t.connection_name,pcb_via_id])
 }
}
const map=getFullConnectivityMapFromCircuitJson(raw);map.addConnections(extraEdges)
board.traces.push(...produced)
write("fresh/augmented-circuit.json.gz",raw)
write("fresh/extra-connectivity.json.gz",extraEdges)
const current=raw.map(e=>e.type==="pcb_plated_hole"&&["hole_with_polygon_pad","pill_hole_with_rect_pad","circular_hole_with_rect_pad"].includes(e.shape)?{...e,hole_offset_x:e.hole_offset_x??0,hole_offset_y:e.hole_offset_y??0}:e)
const phys=getCopperPourConnectivity(current,map),ports=new Map(current.filter(p=>p.type==="pcb_port").map(p=>[p.pcb_port_id,p]))
for(const r of rows){
 const name=byName.get(priorNames.get(r.conn.name));if(!name)throw Error("missing "+r.name)
 r.conn.name=name;r.conn.pointsToConnect=r.conn.pointsToConnect.map(p=>{
  const physical=ports.get(p.pcb_port_id)
  if(!physical||Math.hypot(physical.x-p.x,physical.y-p.y)>0.00001)throw Error("changed "+p.pcb_port_id)
  return {...p,root:phys.physicalRoots.get(p.pcb_port_id)??p.pcb_port_id}
 })
 const used=new Set(r.conn.pointsToConnect.map(p=>p.root))
 r.connectedVias=current.filter(e=>e.type==='pcb_via'&&map.getNetConnectedToId(e.pcb_via_id)===map.getNetConnectedToId(name)&&used.has(phys.physicalRoots.get(e.pcb_via_id))).map(v=>({x:v.x,y:v.y,layers:v.layers,root:phys.physicalRoots.get(v.pcb_via_id)}))
}
write("fresh/current-input.json.gz",board);write("prepared/remaining.json.gz",rows)
console.log("PHYSICAL_STARTED",board.traces.length,JSON.stringify(rows.filter(r=>r.group!=="Supply").reduce((g,r)=>{const s=new Set(r.conn.pointsToConnect.map(p=>p.root));g[r.group]??=[0,0];g[r.group][s.size>1?1:0]++;return g},{})))
