import * as schemas from "circuit-json"
import {getPourPolygon,getSmtPadPolygon,getPlatedHolePolygon,getViaPolygon} from "@tscircuit/circuit-json-util"
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { gunzipSync,gzipSync } from "node:zlib"
import { getFullConnectivityMapFromCircuitJson } from "circuit-json-to-connectivity-map"
import { getCopperPourConnectivity } from "../lib/copper-pour-connectivity/get-copper-pour-connectivity"
const read=(id)=>JSON.parse(gunzipSync(readFileSync("../fresh/"+id+".json.gz")).toString())
const raw=read("circuit")
const isFinitePolygon = polygon => [...polygon.edges].every(edge => [edge.start.x,edge.start.y,edge.end.x,edge.end.y,edge.shape.r ?? 0].every(Number.isFinite))
const geometry = e => {
  if(e.type==="pcb_copper_pour")return getPourPolygon(e)
  if(e.type==="pcb_smtpad")return getSmtPadPolygon(e)
  if(e.type==="pcb_plated_hole")return getPlatedHolePolygon(e)
  if(e.type==="pcb_via")return getViaPolygon(e,e.outer_diameter,e.hole_diameter)
}
let bad=0
const circuit=raw.map(e=>{
  const p=geometry(e)
  if (!p || (isFinitePolygon(p)&& isFinitePolygon(p.scale(1e6,1e6)))) return e
  const schema=schemas[e.type]
  const parsed=schema?.safeParse(e)
  const normal=parsed?.success?parsed.data:e
  const q=geometry(normal)
  if (bad++<8) console.log("INVALID_COPPER_ELEMENT",JSON.stringify({type:e.type,id:e[e.type+"_id"],shape:e.shape,rawFinite:isFinitePolygon(p),scaledFinite:isFinitePolygon(p.scale(1e6,1e6)),parsedFinite:isFinitePolygon(q)&&isFinitePolygon(q.scale(1e6,1e6)),fields:Object.fromEntries(Object.entries(e).filter(([k])=>!["brep_shape","route","points","pad_outline"].includes(k))),defaults:Object.fromEntries(Object.entries(normal).filter(([k])=>!(k in e))),badBoundary:[...p.edges].find(edge=>![edge.start.x,edge.start.y,edge.end.x,edge.end.y,edge.shape.r??0].every(Number.isFinite))?.shape.toJSON()}))
  return normal
})
console.log("INVALID_ELEMENT_COUNT",bad)
const srj=read("phase-2-input")
const names=new Map(circuit.filter(e=>e.type==="source_net").map(e=>[e.source_net_id,e.name]))
const copper=getCopperPourConnectivity(circuit,getFullConnectivityMapFromCircuitJson(circuit))
const pours=circuit.filter(e=>e.type==="pcb_copper_pour")
const pouredNets=new Set(pours.map(p=>p.source_net_id))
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
  if(!shared.length)continue
  connection.externallyConnectedPointIds=[...(connection.externallyConnectedPointIds??[]),...shared]
  changes.push({name:names.get(connection.name),pads:connection.pointsToConnect.length,shared:shared.map(g=>g.length),avoided:shared.reduce((n,g)=>n+g.length-1,0)})
}
console.log("TSX_ALREADY_CONNECTED",JSON.stringify({pours:pours.length,avoided:changes.reduce((n,c)=>n+c.avoided,0),nets:changes}))
mkdirSync("../prepared",{recursive:true})
writeFileSync("../prepared/phase-2-input.json.gz",gzipSync(JSON.stringify(srj)))
writeFileSync("../prepared/islands.json",JSON.stringify(changes,null,2))
