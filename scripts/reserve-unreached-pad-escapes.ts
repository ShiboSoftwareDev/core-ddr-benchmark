import {readFileSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {getFullConnectivityMapFromCircuitJson} from "../checks/node_modules/circuit-json-to-connectivity-map"
import {validateRoutedCopperDrc} from "../bus-solver/node_modules/@tscircuit/fanout-solver"
import {BgaRoutingGrid} from "../bga/lib/bga-escape-routing/BgaRoutingGrid"
import {BgaRoutingCopper} from "../bga/lib/bga-escape-routing/BgaRoutingCopper"
import {findTerminalEscape} from "../bga/lib/bga-escape-routing/findTerminalEscape"
import {getReservedEscapeRoute} from "../bga/lib/bga-escape-routing/getEscapedTraceRoute"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString()),save=(p,v)=>writeFileSync(p,gzipSync(JSON.stringify(v)))
const {unfinished,board}=read("fresh/copper-components.json.gz")
const fixedIds=new Set(read("model/output.json.gz").traces.map(t=>t.pcb_trace_id))
const all=board.traces,hard=all.filter(t=>fixedIds.has(t.pcb_trace_id)),soft=all.filter(t=>!fixedIds.has(t.pcb_trace_id))
const stack=["top","inner1","inner2","bottom"],selected=[],displaced=new Set()
const actual=new Set(JSON.parse(readFileSync("open-names.json","utf8")))
const pkgs=Map.groupBy(board.obstacles.filter(o=>o.componentId&&o.shape==="circle"),o=>o.componentId)
const key=p=>p.x.toFixed(5)+"/"+p.y.toFixed(5)
for(const [component,pads] of pkgs){
 if(pads.length<20)continue
 const centers=new Set(pads.map(o=>key(o.center)))
 const axes=[...new Set(pads.map(o=>+o.center.x.toFixed(5)))].sort((a,b)=>a-b)
 const gaps=axes.slice(1).map((v,i)=>+(v-axes[i]).toFixed(5)).filter(v=>v>.15)
 if(!gaps.length)continue
 const pitch=gaps.toSorted((a,b)=>gaps.filter(g=>g===b).length-gaps.filter(g=>g===a).length)[0]
 const minX=Math.min(...axes),maxX=Math.max(...axes),minY=Math.min(...pads.map(o=>o.center.y)),maxY=Math.max(...pads.map(o=>o.center.y))
 const usable=row=>new Set(row.anchors.filter(a=>a.layers?.length>1||a.x<minX-pitch||a.x>maxX+pitch||a.y<minY-pitch||a.y>maxY+pitch).map(a=>a.root))
 const rows=unfinished.filter(r=>actual.has(r.name)&&r.name!=="GND").map(r=>{
   const escaped=usable(r)
   return {...r,points:r.pads.filter(p=>centers.has(key(p))&&!escaped.has(p.root))}
 }).filter(r=>r.points.length)
 if(!rows.length)continue
 const con=rows.map(r=>({name:r.owner,nominalTraceWidth:board.minTraceWidth,width:board.minTraceWidth,pointsToConnect:r.points}))
 const dims={...board,connections:con,traceClearance:board.minTraceToPadEdgeClearance,viaToPadClearance:board.minViaEdgeToPadEdgeClearance,via:{padDiameter:board.minViaPadDiameter,holeDiameter:board.minViaHoleDiameter},fixedTraces:[]}
 const geometry={...dims,connections:con.map((c,i)=>i?c:{...c,pointsToConnect:[...c.pointsToConnect,{x:minX,y:minY},{x:maxX,y:maxY}]})}
 const grid=new BgaRoutingGrid({board:geometry,bga:{center:pads[0].center,pitch},signalLayers:[0,1,2,3]})
 if(!grid.fitsMemoryBudget())throw Error("Package exceeds raster budget "+component)
 const mask=new BgaRoutingCopper(grid,dims),full=new BgaRoutingCopper(grid,dims),owners=new Map(con.map((c,i)=>[c.name,i+1]))
 for(const t of [...hard,...selected])mask.markRoute(t.route,owners.get(t.connection_name)??-1)
 for(const t of [...all.filter(t=>!displaced.has(t)),...selected])full.markRoute(t.route,owners.get(t.connection_name)??-1)
 const terms=rows.flatMap((r,i)=>r.points.map(point=>({point,terminalId:point.pcb_port_id,owner:i+1,width:board.minTraceWidth,cell:grid.getCell(point,point.layer==="bottom"?3:0),name:r.name,connection:con[i]})))
 const order=terms.map(t=>({t,availability:findTerminalEscape({terminal:t,countSites:true},mask).count})).sort((a,b)=>a.availability-b.availability||a.t.terminalId.localeCompare(b.t.terminalId))
 for(const {t,availability} of order){
  if(!availability){console.log("PIN_BLOCKED_BY_TIMED_COPPER",t.name,t.terminalId);continue}
  const fixed=[...hard,...selected],other=soft.filter(t=>!displaced.has(t)),check=new RoutedBusCopper({...board,buses:[],connections:[t.connection],traces:fixed},fixed)
  let best
  for(const field of [full,mask]){
   const used=[]
   while(used.length<96){
    const pick=findTerminalEscape({terminal:t,countSites:false},field)
    if(!pick.escape)break
    const site=pick.escape.viaSite;used.push(site);field.viaKeepout[site]=1
    const route=getReservedEscapeRoute({...t,...pick.escape},field).map(p=>p.route_type==="via"?{...p,layers:stack}:p)
    if(route[1]?.route_type==="wire"&&Math.hypot(route[1].x-route[0].x,route[1].y-route[0].y)<1e-8)route.splice(1,1)
    const trace={type:"pcb_trace",pcb_trace_id:"reserve-unreached-pad-"+t.terminalId,connection_name:t.connection.name,route}
    if(!check.clearsBoard(trace)||check.isSelfShort(trace)||check.hasConflict(trace,fixed))continue
    const hits=check.conflicts(trace,other),cost=10*new Set(hits.map(k=>k.connection_name)).size+hits.length
    if(!best||cost<best.cost)best={trace,hits,cost}
    if(!cost)break
   }
   for(const site of used)field.viaKeepout[site]=0
   if(best?.cost===0)break
  }
  if(!best){console.log("NO_MANUFACTURABLE_APPROACH",t.name,t.terminalId);continue}
  best.trace.route[0].start_pcb_port_id=t.terminalId
  mask.markRoute(best.trace.route,t.owner);full.markRoute(best.trace.route,t.owner)
  selected.push(best.trace);for(const hit of best.hits)displaced.add(hit)
  console.log("RESERVED_UNREACHED_PAD",JSON.stringify({net:t.name,terminal:t.terminalId,siteOptions:availability,displaced:best.hits.map(t=>[t.connection_name,t.pcb_trace_id])}))
 }
}
console.log("PACKAGE_ACCESS_BEFORE_ORDINARY",JSON.stringify({protected:hard.length,added:selected.length,removed:displaced.size}))
save("previous/after.json.gz",[...all.filter(t=>!displaced.has(t)),...selected])
