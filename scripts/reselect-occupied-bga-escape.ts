import {readFileSync,writeFileSync,mkdirSync,existsSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {BgaRoutingGrid} from "../bga/lib/bga-escape-routing/BgaRoutingGrid"
import {BgaRoutingCopper} from "../bga/lib/bga-escape-routing/BgaRoutingCopper"
import {findTerminalEscape} from "../bga/lib/bga-escape-routing/findTerminalEscape"
import {getReservedEscapeRoute} from "../bga/lib/bga-escape-routing/getEscapedTraceRoute"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString());mkdirSync("guard",{recursive:true})
const board=read("fresh/phase-2-input.json.gz"),routed=read("repaired/output.json.gz").traces,circuit=read("fresh/circuit.json.gz"),layout=read("circuits/icepi-sbc.json.gz"),rows=read("prepared/remaining.json.gz"),stack=["top","inner1","inner2","bottom"]
const buses=board.buses.filter(b=>b.termination?.type!=="plane").map(b=>({...b,referenceConnectionNames:b.lengthMatchToConnectionNames??b.referenceConnectionNames})), timedNames=new Set(buses.flatMap(b=>[...b.connectionNames,...b.referenceConnectionNames??[]]))
const normalize=t=>({...t,route:t.route.map(p=>p.route_type==="via"?{...p,layers:stack}:p)})
const timings=routed.filter(t=>timedNames.has(t.connection_name)).map(normalize),landings=routed.filter(t=>!timedNames.has(t.connection_name)&&!t.pcb_trace_id.startsWith("future-pad-")).map(normalize),displaced=new Set(),reports=[]
const before=read("guard/input.json.gz").input, flags=JSON.parse(readFileSync("guard/chosen.json","utf8"))
const key=q=>q.x.toFixed(5)+"/"+q.y.toFixed(5)
const byVia=new Map(flags.map(q=>[key(q.via),q]))
const pending=routed.filter(t=>t.pcb_trace_id.startsWith("future-pad-"))
const boardCopper=new RoutedBusCopper(board,landings)
const retained=pending.filter(t=>!boardCopper.hasConflict(t,timings))
const selected=retained.slice()
const retry=new Set(pending.filter(t=>!retained.includes(t)).map(t=>t.route[0].start_pcb_port_id))
const signature=t=>t.connection_name+":"+Bun.hash(JSON.stringify(t.route)).toString()
const history=new Set(existsSync("blocked-carriers.json")?JSON.parse(readFileSync("blocked-carriers.json","utf8")):[])
for(const batch of [routed,...(existsSync("initial-fit/output.json.gz")?[read("initial-fit/output.json.gz").traces]:[])]){
 const candidates=batch.filter(t=>t.pcb_trace_id.startsWith("future-pad-"))
 for(const t of batch.filter(t=>timedNames.has(t.connection_name)))if(boardCopper.hasConflict(t,candidates))history.add(signature(t))
}
writeFileSync("blocked-carriers.json",JSON.stringify([...history]))
const held=timings.filter(t=>history.has(signature(t)))
const byPort=new Map(before.traces.filter(t=>t.route[0]?.start_pcb_port_id&&t.pcb_trace_id.startsWith("future-pad-")).map(t=>[t.route[0].start_pcb_port_id,byVia.get(key(t.route.find(q=>q.route_type==="via")))]))
const original=t=>{const via=t.route.find(q=>q.route_type==="via"),f=byPort.get(t.route[0].start_pcb_port_id)??byVia.get(key(via));return f?{...f,via}:undefined}
for(const t of retained){const f=original(t);if(!f)throw Error("Unknown BGA landing");reports.push(f)}
console.log("UNMOVABLE_CARRIERS",JSON.stringify({remainingPads:[...retry],timings:held.map(t=>t.connection_name),retained:selected.length}))

if(timings.length!==52||landings.length!==29)throw Error("Unexpected phase split: "+JSON.stringify([timings.length,landings.length]))
const coord=p=>p.x.toFixed(5)+"/"+p.y.toFixed(5)
for(const part of layout.parts.filter(p=>/bga/i.test(p.footprint)&&(process.env.INITIAL!=="ram"||p.name==="U2"))){
 const sc=circuit.find(e=>e.type==="source_component"&&e.name===part.name),pc=circuit.find(e=>e.type==="pcb_component"&&e.source_component_id===sc.source_component_id)
 const pads=board.obstacles.filter(o=>o.componentId===pc.pcb_component_id&&o.shape==="circle"),centers=new Set(pads.map(o=>coord(o.center)))
 const x=[...new Set(pads.map(o=>+o.center.x.toFixed(5)))].sort((a,b)=>a-b),d=x.slice(1).map((v,i)=>+(v-x[i]).toFixed(5)).filter(v=>v>.15)
 const pitch=d.sort((a,b)=>d.filter(x=>x===b).length-d.filter(x=>x===a).length)[0]
 const con=rows.map(r=>({...r.conn,nominalTraceWidth:board.minTraceWidth,width:board.minTraceWidth,label:r.name,pointsToConnect:r.conn.pointsToConnect.filter(p=>centers.has(coord(p)))})).filter(c=>c.pointsToConnect.length)
 if(!con.length)continue
 const dim={...board,connections:con,traceClearance:board.minTraceToPadEdgeClearance,viaToPadClearance:board.minViaEdgeToPadEdgeClearance,via:{padDiameter:board.minViaPadDiameter,holeDiameter:board.minViaHoleDiameter},fixedTraces:[]}
 const grid=new BgaRoutingGrid({board:dim,bga:{center:pads[0].center,pitch},signalLayers:[0,1,2,3]})
 if(!grid.fitsMemoryBudget())throw Error("Package raster exceeded its memory budget")
 const post=new BgaRoutingCopper(grid,dim),pre=new BgaRoutingCopper(grid,dim)
 for(const t of [...landings,...timings])post.markRoute(t.route,-1)
 for(const t of [...landings,...retained,...held])pre.markRoute(t.route,-1)
 const terms=con.flatMap((c,i)=>c.pointsToConnect.map(point=>({point,width:grid.widthByConnectionName.get(c.name),cell:grid.getCell(point,point.layer==="bottom"?3:0),owner:i+1,terminalId:point.pcb_port_id,connection:c})))
 const options=terms.filter(t=>retry.has(t.terminalId)).map(t=>({t,avail:findTerminalEscape({terminal:t,countSites:true},pre)})).sort((a,b)=>a.avail.count-b.avail.count||a.t.terminalId.localeCompare(b.t.terminalId))
 console.log("ACCESS_LOST_WITH_MEMORY",part.name,JSON.stringify(options.map(({t,avail})=>[t.connection.label,avail.count])))
 for(const {t,avail} of options){
  if(!avail.count){console.log("BLOCKED_BY_PROTECTED_CARRIER",t.terminalId);continue}
  const old=[...landings,...selected,...held],validator=new RoutedBusCopper({...board,buses:[],connections:[t.connection]},old),used=[]
  let best
  while(used.length<256){
   const pick=findTerminalEscape({terminal:t,countSites:false},pre)
   if(!pick.escape)break
   const site=pick.escape.viaSite;used.push(site);pre.viaKeepout[site]=1
   const route=getReservedEscapeRoute({...t,...pick.escape},pre).map(p=>p.route_type==="via"?{...p,layers:stack}:p)
   if(route[1]?.route_type==="wire"&&Math.hypot(route[1].x-route[0].x,route[1].y-route[0].y)<1e-9)route.splice(1,1)
   const trace={type:"pcb_trace",pcb_trace_id:"future-pad-"+t.terminalId,connection_name:t.connection.name,route}
   if(!validator.clearsBoard(trace)||validator.isSelfShort(trace)||validator.hasConflict(trace,old))continue
   const affected=[...new Set(validator.conflicts(trace,timings).map(t=>t.connection_name))]
   const hits=timings.filter(t=>affected.includes(t.connection_name))
   const detail=hits.map(t=>{
    let wireHits=0,viaHits=0
    for(let i=0;i<t.route.length;i++){
      const p=t.route[i],next=t.route[i+1]
      const atom=p.route_type==="via"?[p]:next?.route_type==="wire"&&next.layer===p.layer?[p,next]:[]
      if(!atom.length||!validator.hasConflict({...t,route:atom},[trace]))continue
      if(p.route_type==="via")viaHits++;else wireHits++
    }
    return {name:t.connection_name,wireHits,viaHits}
   })
   const added=affected.filter(n=>!displaced.has(n)).length
   const score=added*10000+affected.length*1000+detail.reduce((a,h)=>a+h.wireHits+h.viaHits*6,0)

   if(!best||score<best.score)best={trace,affected,detail,score}
   if(!score)break
  }
  for(const site of used)pre.viaKeepout[site]=0
  if(!best)continue
  best.trace.route[0].start_pcb_port_id=t.terminalId;selected.push(best.trace);pre.markRoute(best.trace.route,t.owner)
  for(const net of best.affected)displaced.add(net)
  reports.push({part:part.name,net:t.connection.label,via:best.trace.route.find(p=>p.route_type==="via"),displaced:best.affected,detail:best.detail})
 }
}
console.log("REQUIRED_SURFACE_ESCAPES",JSON.stringify({count:selected.length,displaced:[...displaced],reports}))
for(const prev of pending){if(selected.some(t=>t.pcb_trace_id===prev.pcb_trace_id))continue;const f=original(prev);if(!f)throw Error("Lost original mandatory landing");selected.push(prev);reports.push(f)}
if(selected.length!==pending.length)throw Error("Required accessible pin count changed")
const ddr={...board,copperLayerDepthsMm:before.copperLayerDepthsMm,buses,connections:board.connections.filter(c=>timedNames.has(c.name)),traces:[...landings,...selected]}
writeFileSync("guard/input.json.gz",gzipSync(JSON.stringify({input:ddr,routedTraces:timings})))
writeFileSync("guard/chosen.json",JSON.stringify(reports,null,2))
