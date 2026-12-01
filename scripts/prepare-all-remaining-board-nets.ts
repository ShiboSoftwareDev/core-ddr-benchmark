import {mkdirSync,readFileSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {getFullConnectivityMapFromCircuitJson} from "circuit-json-to-connectivity-map"
import {getCopperPourConnectivity} from "../lib/copper-pour-connectivity/get-copper-pour-connectivity"
const read=p=>JSON.parse(gunzipSync(readFileSync("../"+p)).toString())
const board=read("fresh/phase-5-input.json.gz"),circuit=read("fresh/circuit.json.gz"),all=read("unphased/phase-2-input.json.gz"),old=read("unphased/circuit.json.gz")
const byName=new Map(circuit.filter(e=>e.type==="source_net").map(n=>[n.name,n.source_net_id]))
const oldNames=new Map(old.filter(e=>e.type==="source_net").map(n=>[n.source_net_id,n.name]))
const layout=read("circuits/icepi-sbc.json.gz"),design=new Map(layout.nets.map(n=>[n.selectorName,n]))
const copper=getCopperPourConnectivity(circuit.map(e=>e.type==="pcb_plated_hole"&&["hole_with_polygon_pad","pill_hole_with_rect_pad","circular_hole_with_rect_pad"].includes(e.shape)?{...e,hole_offset_x:e.hole_offset_x??0,hole_offset_y:e.hole_offset_y??0}:e),getFullConnectivityMapFromCircuitJson(circuit))
const actualPorts=new Map(circuit.filter(e=>e.type==="pcb_port").map(p=>[p.pcb_port_id,p]))
const powerNames=new Set(circuit.filter(e=>e.type==="pcb_copper_pour").map(e=>e.source_net_id))
const finishedStorage=new Set(board.connections.map(c=>c.name)),groups=[]
for(const c of all.connections){
 const name=oldNames.get(c.name)
 if(!name||!design.has(name))throw Error("Unmapped electrical net "+c.name)
 const d=design.get(name),owner=byName.get(name)
 if(!owner)throw Error("Current TSX is missing "+name)
 if(finishedStorage.has(owner))continue
 const pts=c.pointsToConnect.map(point=>{
    const p=actualPorts.get(point.pcb_port_id)
    if(p&&Math.hypot(p.x-point.x,p.y-point.y)>1e-5)throw Error("Footprint port moved between captures "+point.pcb_port_id)
    return point
 })
 const conn={...c,name:owner,pointsToConnect:pts};delete conn.externallyConnectedPointIds
 const islands=[]
 if(powerNames.has(owner))for(const p of pts){
  if(!p.pcb_port_id||!p.pointId)continue
  const existing=islands.find(group=>copper.arePortsConnected([group[0].pcb_port_id,p.pcb_port_id]))
  if(existing)existing.push(p);else islands.push([p])
 }
 const shared=islands.filter(g=>g.length>1).map(g=>g.map(p=>p.pointId))
 if(shared.length)conn.externallyConnectedPointIds=shared
 const label=d.name
 const bga=d.pins.some(p=>layout.parts.some(part=>/bga/i.test(part.footprint)&&p.startsWith("."+part.name+" ")))
 const group=label.startsWith("+")||label==="GND"||label==="/H3/AGND"?"Supply":!bga?"Peripheral signals":/GPDI/.test(label)?"HDMI":/GPIO/.test(label)?"GPIO":/USB_/.test(label)?"USB":/SDIO_|BT_|WL_|WIFI_/.test(label)?"Wireless":/EPHY/.test(label)?"Ethernet":/X24M|X32K/.test(label)?"Oscillators":/AUDIO/.test(label)?"Audio":"Control signals"
 groups.push({conn,name,group})
 if(group==="Supply")console.log("NATIVE_RAIL_REQUIREMENTS",label,pts.length,shared.map(g=>g.length),d.pins.length)
}
const counts=Object.fromEntries([...new Set(groups.map(g=>g.group))].map(name=>[name,groups.filter(g=>g.group===name).length]))
if(groups.length+finishedStorage.size!==180)throw Error("Unexpected board net count "+JSON.stringify(counts))
console.log("COMPLETE_DESIGN_INPUT",JSON.stringify({ordinary:groups.length,storage:finishedStorage.size,groups:counts}))
mkdirSync("../prepared",{recursive:true});writeFileSync("../prepared/remaining.json.gz",gzipSync(JSON.stringify(groups)))
