import {readFileSync} from "node:fs"
import {gunzipSync} from "node:zlib"
const read=n=>JSON.parse(gunzipSync(readFileSync("fresh/"+n+".json.gz")).toString())
const p=read("phase-3-input"),c=read("circuit")
const name=new Map(c.filter(v=>v.type==="source_net").map(v=>[v.source_net_id,v.name]))
const tally=(a)=>Object.fromEntries([...new Set(a)].map(k=>[k,a.filter(x=>x===k).length]))
const li=p.traces??[],port=new Map(c.filter(v=>v.type==="pcb_port").map(v=>[v.pcb_port_id,v]))
const sampleGroup=p.buses?.find(b=>b.lengthMatchingPaths?.length)
console.log("BRIDGE_STRUCTURE",JSON.stringify({keys:Object.keys(p),bounds:p.bounds,sample:p.connections[0],sampleBus:sampleGroup,allowedLayers:p.allowedLayers,traceNames:li.slice(0,4).map(t=>[t.connection_name,t.source_trace_id,t.pcb_trace_id]),largeObstacles:p.obstacles.filter(o=>o.width>10&&o.height>10).map(o=>[o.center,o.width,o.height,o.connectedTo?.slice(0,2),o.layers]),layers:tally(p.connections.flatMap(c=>c.pointsToConnect.map(v=>v.layer??v.layers?.join("/")))),fanoutLayers:tally(li.flatMap(t=>t.route.filter(q=>q.route_type==="wire").map(q=>q.layer)))}).slice(0,16400))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),length=t=> t.route.slice(1).reduce((n,e,i)=>n+(e.route_type==="wire"&&t.route[i].route_type==="wire"&&t.route[i].layer===e.layer?dist(t.route[i],e):0),0)
const all=c.filter(v=>v.type==="source_trace")
console.log("TRACE_NETS",JSON.stringify(li.filter(t=>t.connection_name===p.connections[0].name||t.connection_name===p.connections[24]?.name).map(t=>[t.connection_name,t.source_trace_id,t.pcb_trace_id,length(t),t.route[0],t.route.at(-1)])).slice(0,4600))
for(const cn of p.connections){
 const fixed=li.filter(t=>t.connection_name===cn.name||cn.source_trace_id&&t.source_trace_id===cn.source_trace_id)
 const rows=cn.pointsToConnect.map(pt=>({id:pt.pcb_port_id,pt:[pt.x,pt.y,pt.layer],prefixes:fixed.filter(t=>[t.route[0],t.route.at(-1)].some(e=>e&&dist(e,pt)<1e-5)).map(t=>[t.connection_name,+length(t).toFixed(3)])}))
 console.log("NATIVE_BRIDGE",JSON.stringify({name:cn.name,net:name.get(cn.name),fixed:fixed.length,ports:rows}).slice(0,2300))
}
