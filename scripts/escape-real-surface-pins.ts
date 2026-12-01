import {readFileSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {BgaRoutingGrid} from "../bga/lib/bga-escape-routing/BgaRoutingGrid"
import {BgaRoutingCopper} from "../bga/lib/bga-escape-routing/BgaRoutingCopper"
import {findTerminalEscape} from "../bga/lib/bga-escape-routing/findTerminalEscape"
import {getReservedEscapeRoute} from "../bga/lib/bga-escape-routing/getEscapedTraceRoute"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString()),save=(p,v)=>writeFileSync(p,gzipSync(JSON.stringify(v)))
const board=read("fresh/phase-5-input.json.gz"),circuit=read("fresh/circuit.json.gz"),rows=read("prepared/remaining.json.gz"),layout=read("circuits/icepi-sbc.json.gz")
const names=new Map(circuit.filter(e=>e.type==="source_net").map(n=>[n.name,n.source_net_id])),labels=new Map([...names].map(([n,id])=>[id,n]))
const native=rows.map(r=>({...r.conn,label:r.name,group:r.group})).concat(board.connections.map(c=>({...c,label:labels.get(c.name),group:"Storage"})))
const coords=p=>p.x.toFixed(5)+"/"+p.y.toFixed(5)
const physical=new Map(circuit.filter(e=>e.type==="pcb_component").map(c=>[c.pcb_component_id,c.source_component_id]))
const partName=new Map(circuit.filter(e=>e.type==="source_component").map(c=>[c.source_component_id,c.name]))
const originals=new Set(board.traces.flatMap(t=>[coords(t.route[0]),coords(t.route.at(-1))]))
const generated=[],stack=["top","inner1","inner2","bottom"],reports=[]
for(const part of layout.parts.filter(p=>/bga/i.test(p.footprint))){
 const partId=[...physical].find(([id,source])=>partName.get(source)===part.name)?.[0]
 const pads=board.obstacles.filter(o=>o.componentId===partId&&o.shape==="circle")
 if(pads.length<4)continue
 const centers=new Set(pads.map(o=>coords(o.center)))
 const unique=v=>[...new Set(v.map(x=>+x.toFixed(5)))].sort((a,b)=>a-b)
 const axis=unique(pads.map(p=>p.center.x)),gaps=axis.slice(1).map((x,i)=>+(x-axis[i]).toFixed(5)).filter(x=>x>.15)
 const pitch=gaps.toSorted((a,b)=>gaps.filter(x=>x===b).length-gaps.filter(x=>x===a).length)[0]
 const bga={center:pads[0].center,pitch}
 const cons=native.map(c=>({...c,pointsToConnect:c.pointsToConnect.filter(p=>centers.has(coords(p))&&!originals.has(coords(p)))})).filter(c=>c.pointsToConnect.length&&(process.env.INITIAL==="signals-and-supply"||c.group!=="Supply"))
 if(!cons.length)continue
 const dimensions={...board,connections:cons,traceClearance:board.minTraceToPadEdgeClearance,viaToPadClearance:board.minViaEdgeToPadEdgeClearance,via:{padDiameter:board.minViaPadDiameter,holeDiameter:board.minViaHoleDiameter},fixedTraces:[]}
 const request={board:dimensions,bga,signalLayers:[0,1,2,3]},grid=new BgaRoutingGrid(request)
 if(!grid.fitsMemoryBudget())throw Error("Not a local component raster: "+JSON.stringify({part:part.name,pitch,cols:grid.columns,rows:grid.rows}))
 const copper=new BgaRoutingCopper(grid,dimensions),owner=new Map(cons.map((c,i)=>[c.name,i+1]))
 for(const t of [...board.traces,...generated])copper.markRoute(t.route,owner.get(t.connection_name)??-1)
 const terminals=cons.flatMap((c,i)=>c.pointsToConnect.map(p=>({connection:c,point:p,owner:i+1,width:grid.widthByConnectionName.get(c.name),cell:grid.getCell(p,p.layer==="bottom"?3:0),terminalId:p.pcb_port_id})))
 const options=terminals.map(t=>({t,...findTerminalEscape({terminal:t,countSites:true},copper)})).sort((a,b)=>a.count-b.count||b.distance-a.distance||a.t.terminalId.localeCompare(b.t.terminalId))
 const escaped=[],blocked=[],invalid=[]
 for(const o of options){
   const t=o.t,found=findTerminalEscape({terminal:t,countSites:false},copper)
   if(!found.escape){blocked.push(t.connection.label);continue}
   const route=getReservedEscapeRoute({...t,...found.escape},copper).map(p=>p.route_type==="via"?{...p,layers:stack}:p)
   const trace={type:"pcb_trace",pcb_trace_id:"auto-bga-"+t.terminalId,connection_name:t.connection.name,route}
   const owned=[...board.traces,...generated],state={...board,buses:[],connections:[t.connection],traces:owned}
   const checked=new RoutedBusCopper(state,owned)
   if(checked.hasConflict(trace,owned)||!checked.clearsBoard(trace)||checked.isSelfShort(trace)){invalid.push(t.connection.label);continue}
   route[0].start_pcb_port_id=t.terminalId
   copper.markRoute(route,t.owner);generated.push(trace);escaped.push(t.terminalId)
 }
 const record={part:part.name,pitch,pads:terminals.length,clearInitially:options.filter(o=>o.count).length,escaped:escaped.length,blocked,invalid}
 reports.push(record);console.log("EARLY_NATIVE_BGA_EXITS",JSON.stringify(record))
}
save("fresh/automatic-escapes.json.gz",generated)
console.log("AUTOMATIC_ESCAPES",generated.length)
