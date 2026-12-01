import {readFileSync} from "node:fs"
import {gunzipSync} from "node:zlib"
import {getFullConnectivityMapFromCircuitJson} from "../checks/node_modules/circuit-json-to-connectivity-map"
import {BgaRoutingGrid} from "../bga/lib/bga-escape-routing/BgaRoutingGrid"
import {BgaRoutingCopper} from "../bga/lib/bga-escape-routing/BgaRoutingCopper"
import {findTerminalEscape} from "../bga/lib/bga-escape-routing/findTerminalEscape"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const stage=read("fresh/phase-2-input.json.gz"),plan=read("height/output.json.gz").traces,raw=read("fresh/circuit.json.gz"),layout=read("circuits/icepi-sbc.json.gz")
const map=getFullConnectivityMapFromCircuitJson(raw),net=id=>map.getNetConnectedToId(id)??id
const sources=new Map(raw.filter(e=>e.type==="source_component").map(e=>[e.source_component_id,e.name])),partName=new Map(raw.filter(e=>e.type==="pcb_component").map(e=>[e.pcb_component_id,sources.get(e.source_component_id)]))
const pIds=new Map(raw.filter(e=>e.type==="pcb_port").map(p=>[p.pcb_port_id,p])),allPads=raw.filter(e=>e.type==="pcb_smtpad")
const netNames=new Map(raw.filter(e=>e.type==="source_net").map(n=>[net(n.source_net_id),n]))
const layoutNets=new Map(layout.nets.map(n=>[n.selectorName,n]))
const timed=new Set(stage.buses.filter(b=>b.termination?.type!=="plane").flatMap(b=>b.connectionNames))
const checks=new Set(["Net-(U2-ZQ)","VREF","Net-(U1A-SZQ)","/H3/PWR_DRAM","Net-(U22-VDDI)","+3V3_AVCC","+3V3_IO","/H3/SD_D2","/H3/SD_DET","/H3/EPHY_TX+","/H3/eMMC_D2","/H3/SDIO_D1","VDD_CPUS","/H3/X32KO","/H3/PWR_CPUFB","/H3/BT_HOST_WAKE","/H3/KEYADC","/GPIO/GPIO10","/GPIO/GPIO24","/H3/RECOVERY"])
const xy=p=>p.x.toFixed(4)+"/"+p.y.toFixed(4)
const results=[]
for(const [id,label] of partName) {
 if(!["U1","U2","U22"].includes(label))continue
 const pads=allPads.filter(p=>p.pcb_component_id===id&&p.shape==="circle"),pitch=label==="U1"?.65:label==="U2"?.8:.5
 const padAt=new Map(pads.map(p=>[xy(p),p])),pins=new Map()
 for(const p of pads){
  const port=pIds.get(p.pcb_port_id),source=netNames.get(net(p.pcb_port_id)),info=source&&layoutNets.get(source.name)
  if(!port||!source||!info)continue
  if(!pins.has(source.source_net_id))pins.set(source.source_net_id,{name:source.source_net_id,label:info.name,pointsToConnect:[],width:info.width??stage.minTraceWidth})
  pins.get(source.source_net_id).pointsToConnect.push({x:port.x,y:port.y,layer:p.layer,pcb_port_id:p.pcb_port_id})
 }
 const owners=[...pins.values()]
 for(const mapping of ["srj","physical-pad-owners"])for(const width of ["nominal","escape-width"]){
  const con=owners.map(c=>({...c,width:width==="nominal"?c.width:stage.minTraceWidth,nominalTraceWidth:width==="nominal"?c.width:stage.minTraceWidth}))
  const obs=mapping==="srj"?stage.obstacles:stage.obstacles.map(o=>{
   const pad=o.componentId===id&&padAt.get(xy(o.center))
   const owner=pad&&netNames.get(net(pad.pcb_port_id))
   return owner?{...o,connectedTo:[...new Set([...o.connectedTo,owner.source_net_id,pad.pcb_port_id])]}:o
  })
  const dim={...stage,obstacles:obs,connections:con,traceClearance:stage.minTraceToPadEdgeClearance,viaToPadClearance:stage.minViaEdgeToPadEdgeClearance,via:{padDiameter:stage.minViaPadDiameter,holeDiameter:stage.minViaHoleDiameter},fixedTraces:[]}
  const grid=new BgaRoutingGrid({board:dim,bga:{center:pads[0],pitch},signalLayers:[0,1,2,3]})
  if(!grid.fitsMemoryBudget())throw Error("Unexpected package grid size")
  for(const [name,routes] of [["empty",[]],["power",plan.filter(t=>!timed.has(t.connection_name))],["memory-and-power",plan]]){
   const copper=new BgaRoutingCopper(grid,dim)
   for(const t of routes)copper.markRoute(t.route,-1)
   const evidence=[]
   for(const [i,c] of con.entries())if(checks.has(c.label))for(const point of c.pointsToConnect){
     const cell=grid.getCell(point,0),owner=i+1,width=grid.widthByConnectionName.get(c.name)
     const wireOwner=copper.wires.get(width)[cell]
     const term={point,width,cell,owner,terminalId:point.pcb_port_id}
     const picked=findTerminalEscape({terminal:term,countSites:false},copper)
     if(!picked.escape){
      const obstacle=stage.obstacles.find(o=>o.componentId===id&&xy(o.center)===xy(point))
      evidence.push([c.label,point.pcb_port_id,wireOwner===-1?"blocked":wireOwner===owner?"own":"other",obstacle?.connectedTo?.slice(0,6)])
     }
   }
   results.push({part:label,mapping,width,stage:name,failed:evidence})
   console.log("REAL_BGA_ACCESS",JSON.stringify({part:label,mapping,width,stage:name,failed:evidence.length,details:evidence.slice(0,8)}))
  }
 }
}
await Bun.write("access.json",JSON.stringify(results,null,2))
