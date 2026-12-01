import {readFileSync} from "node:fs"
import {gunzipSync} from "node:zlib"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const a=read("height/input.json.gz"),traces=read("height/output.json.gz").traces,raw=read("fresh/circuit.json.gz"),layout=read("circuits/icepi-sbc.json.gz"),measurement=JSON.parse(readFileSync("measured/project-timing.json","utf8"))
const names=new Map(layout.nets.map(n=>[n.selectorName,n.name])),native=new Map(raw.filter(e=>e.type==="source_net").map(n=>[n.source_net_id,names.get(n.name)]))
const delta=[],all=[]
for(const c of a.connections.filter(c=>c.pointsToConnect.length===2)){
 const name=native.get(c.name),r=measurement.nets[name],sites=new Map(),rows=traces.filter(t=>t.connection_name===c.name)
 for(const t of rows)for(const p of t.route)if(p.route_type==="via"){
 const xy=p.x.toFixed(6)+"/"+p.y.toFixed(6),layers=sites.get(xy)??new Set()
 layers.add(p.from_layer);layers.add(p.to_layer);sites.set(xy,layers)
 }
 const outer=[...sites.values()].filter(s=>s.has("top")&&s.has("bottom")).length,outerPrediction=r.planar+outer*measurement.throughViaSpan
 const error=outerPrediction-r.native
 const record={name,wire:r.planar,api:r.native,padPath:measurement.stackupPadLengths[name],predicted:outerPrediction,error,layers:[...sites.values()].map(s=>[...s])}
 all.push(record);if(Math.abs(error)>0.000055)delta.push(record)
}
console.log("KICAD_OUTER_COPPER_TEST",JSON.stringify({compared:all.length,matched:all.length-delta.length,mismatched:delta.slice(0,8),strobes:all.filter(r=>r.name.includes("DQS"))}))
