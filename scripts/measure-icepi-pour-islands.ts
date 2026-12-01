import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { gunzipSync,gzipSync } from "node:zlib"
import { getFullConnectivityMapFromCircuitJson } from "circuit-json-to-connectivity-map"
import { getCopperPourConnectivity } from "../lib/copper-pour-connectivity/get-copper-pour-connectivity"
const read=(id)=>JSON.parse(gunzipSync(readFileSync("../fresh/"+id+".json.gz")).toString())
// Apply the geometry utility's zero-offset default before its polygon conversion.
const circuit=read("circuit").map(e=>e.type==="pcb_plated_hole" && (e.shape==="circular_hole_with_rect_pad" || e.shape==="pill_hole_with_rect_pad" || e.shape==="hole_with_polygon_pad") ?
  {...e,hole_offset_x:e.hole_offset_x??0,hole_offset_y:e.hole_offset_y??0} : e)
const srj=read("phase-2-input")
const names=new Map(circuit.filter(e=>e.type==="source_net").map(e=>[e.source_net_id,e.name]))
const copper=getCopperPourConnectivity(circuit,getFullConnectivityMapFromCircuitJson(circuit))
const pours=circuit.filter(e=>e.type==="pcb_copper_pour")
const pouredNets=new Set(pours.map(p=>p.source_net_id))
console.log("POUR_INPUT_SAMPLE",JSON.stringify({pours:pours.slice(0,2).map(p=>[p.pcb_copper_pour_id,p.source_net_id]),firstPower:srj.connections.find(c=>pouredNets.has(c.name))?.pointsToConnect.slice(0,3)}))
const changes=[]
for(const connection of srj.connections){
  if(!pouredNets.has(connection.name)) continue
  const groups=[]
  for(const p of connection.pointsToConnect){
    if(!p.pcb_port_id||!p.pointId)continue
    const match=groups.find(g=>copper.arePortsConnected([g[0].pcb_port_id,p.pcb_port_id]))
    if(match)match.push(p);else groups.push([p])
  }
  const shared=groups.filter(g=>g.length>1).map(g=>g.map(p=>p.pointId))
  const layout=JSON.parse(gunzipSync(readFileSync("../circuits/icepi-sbc.json.gz")).toString())
  const source=layout.nets.find(n=>n.selectorName===names.get(connection.name))
  if (source?.pins.some(p=>p.startsWith(".U1 "))) {
    const counts={}
    const max=groups.reduce((a,b)=>a.length>=b.length?a:b,[])
    const hard=[]
    for(const part of layout.parts.filter(p=>/bga/i.test(p.footprint))){
      const key=part.name
      const pinNames=source.pins.filter(p=>p.startsWith("."+key+" ")).map(p=>p.split(".").at(-1))
      let inMain=0,anyPhysical=0
      for(const pad of part.pads.filter(p=>pinNames.includes(p.pin))){
        const point=connection.pointsToConnect.find(p=>Math.hypot(p.x-part.x-pad.x,p.y-part.y-pad.y)<1e-6)
        if(!point)continue
        const island=groups.find(g=>g.includes(point))
        const onPour=copper.arePortsConnected([point.pcb_port_id,point.pcb_port_id])
        anyPhysical+=Number(onPour);inMain+=Number(onPour&&island===max)
        if(key==="U1"&&["P15","P16","P17","R14","R16","T13","T14","T15"].includes(pad.number))
          hard.push({pad:pad.number,net:source.name,onPour,islandSize:island?.length})
      }
      counts[key]={pins:pinNames.length,inMain,onPour:anyPhysical}
    }
    console.log("BGA_ON_ACTUAL_COPPER",JSON.stringify({net:source.name,counts,hard}))
  }
  if(!shared.length)continue
  connection.externallyConnectedPointIds=[...(connection.externallyConnectedPointIds??[]),...shared]
  changes.push({name:names.get(connection.name),pads:connection.pointsToConnect.length,shared:shared.map(g=>g.length),avoided:shared.reduce((n,g)=>n+g.length-1,0)})
}
console.log("TSX_ALREADY_CONNECTED",JSON.stringify({pours:pours.length,avoided:changes.reduce((n,c)=>n+c.avoided,0),nets:changes}))
mkdirSync("../prepared",{recursive:true})
writeFileSync("../prepared/phase-2-input.json.gz",gzipSync(JSON.stringify(srj)))
writeFileSync("../prepared/islands.json",JSON.stringify(changes,null,2))
