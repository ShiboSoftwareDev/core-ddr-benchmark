import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
const read = (name) => JSON.parse(gunzipSync(readFileSync(name)))
const circuit = read("fresh/circuit.json.gz")
const srj = read("fresh/phase-2-input.json.gz")
const layout = read("circuits/icepi-sbc.json.gz")
const ports = new Map(circuit.filter(x=>x.type==="pcb_port").map(x=>[x.pcb_port_id,x]))
const srcPorts = new Map(circuit.filter(x=>x.type==="source_port").map(x=>[x.source_port_id,x]))
const srcParts = new Map(circuit.filter(x=>x.type==="source_component").map(x=>[x.source_component_id,x]))
const nets = new Map(circuit.filter(x=>x.type==="source_net").map(x=>[x.source_net_id,x.name]))
console.log("ORDINARY_FIELDS",Object.keys(srj), "POUR_EXAMPLE",JSON.stringify(srj.copperPours?.[0]??null).slice(0,650),"CONN_FIELDS",Object.keys(srj.connections[0]))
console.log("LAYOUT_FIELDS",Object.keys(layout.parts[0]), Object.keys(layout.parts[0].pads[0]),JSON.stringify(layout.parts[0].pads[0]).slice(0,360),"NATIVE_POURS",Object.entries(Object.groupBy(layout.pours,p=>p.layer+" "+p.selectorName)).map(([name,pours])=>[name,pours.length]))
for (const [name, ids] of [["source_net_51",["pcb_port_755","pcb_port_1345","pcb_port_771","pcb_port_754"]],["source_net_50",["pcb_port_789","pcb_port_790"]]]) {
 const conn=srj.connections.find(c=>c.name===name)
 console.log("POWER_NET", name,nets.get(name),conn?.pointsToConnect.length, "FIELDS",Object.keys(conn??{}))
 for(const id of ids){
   const p=ports.get(id),s=srcPorts.get(p.source_port_id),part=srcParts.get(s.source_component_id)
   const selector="."+part.name+" > .pin"+s.pin_number
   const pad=layout.parts.find(x=>x.name===part.name)?.pads?.filter(x=>x.portHints?.includes("pin"+s.pin_number)||x.pin==="pin"+s.pin_number)
   console.log("POWER_ENDPOINT",JSON.stringify({id,selector,physical:s.port_hints??s.name,part:part.name,x:p.x,y:p.y,layers:p.layers,point:conn?.pointsToConnect.find(t=>t.pcb_port_id===id),native:pad}).slice(0,1600))
 }
}
console.log("DDR_PHASE",Object.keys(read("fresh/phase-1-output.json.gz")),read("fresh/phase-1-output.json.gz").traces?.[0]?.connection_name)
