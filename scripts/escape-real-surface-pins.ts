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
const board=read("fresh/phase-5-input.json.gz"),circuit=read("fresh/circuit.json.gz"),rows=read("prepared/remaining.json.gz"),layout=read("circuits/icepi-sbc.json.gz")
const names=new Map(circuit.filter(e=>e.type==="source_net").map(n=>[n.name,n.source_net_id])),labels=new Map([...names].map(([n,id])=>[id,n]))
const native=rows.map(r=>({...r.conn,label:r.name,group:r.group})).concat(board.connections.map(c=>({...c,label:labels.get(c.name),group:"Storage"})))
const coords=p=>p.x.toFixed(5)+"/"+p.y.toFixed(5)
const physical=new Map(circuit.filter(e=>e.type==="pcb_component").map(c=>[c.pcb_component_id,c.source_component_id]))
const partName=new Map(circuit.filter(e=>e.type==="source_component").map(c=>[c.source_component_id,c.name]))
const connectivity=getFullConnectivityMapFromCircuitJson(circuit)
const owners=new Map(native.map(c=>[connectivity.getNetConnectedToId(c.name),c.name]))
const named=t=>({...t,connection_name:owners.get(connectivity.getNetConnectedToId(t.connection_name))??t.connection_name,route:t.route.map(p=>p.route_type==="via"?{...p,layers:["top","inner1","inner2","bottom"]}:p)})
const stock=read("native-storage/phase-5-output.json.gz").traces
const storageNames=new Set(board.connections.map(c=>c.name))
const earlier=new Set(board.traces.map(t=>t.pcb_trace_id))
const requestedTrunks=stock.filter(t=>storageNames.has(t.connection_name)&&!earlier.has(t.pcb_trace_id)).map(named)
const prior=board.traces.map(named),displaced=new Set(),failReasons={}
const baseCopper=new RoutedBusCopper({...board,buses:[]},prior)
const unsafe=new Set(requestedTrunks.filter(t=>baseCopper.hasConflict(t,prior)||!baseCopper.clearsBoard(t)).map(t=>t.connection_name))
const trunks=requestedTrunks.filter(t=>!unsafe.has(t.connection_name))
console.log("PRESERVED_STORAGE_CHECK",JSON.stringify({candidates:requestedTrunks.length,safe:trunks.length,lost:[...unsafe].map(n=>labels.get(n))}))
const originals=new Set(board.traces.flatMap(t=>[coords(t.route[0]),coords(t.route.at(-1))]))
function reachableCells(mask, grid, owner, layers){
 const area=grid.layerSize,cols=grid.columns,rows=grid.rows
 const seen=new Uint8Array(area*grid.layerCount),queue=new Int32Array(area)
 for(const z of layers){
   const base=z*area;let head=0,tail=0
   const add=i=>{if(!seen[base+i]&&(mask[base+i]===0||mask[base+i]===owner)){seen[base+i]=1;queue[tail++]=i}}
   for(let x=0;x<cols;x++){add(x);add(area-cols+x)}
   for(let y=1;y<rows-1;y++){add(y*cols);add((y+1)*cols-1)}
   while(head<tail){const i=queue[head++],x=i%cols,y=Math.floor(i/cols)
     for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
       if((dx||dy)&&x+dx>=0&&x+dx<cols&&y+dy>=0&&y+dy<rows)add(i+dy*cols+dx)
     }
   }
 }
 return seen
}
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
 const cons=native.map(c=>({...c,pointsToConnect:c.pointsToConnect.filter(p=>centers.has(coords(p))&&!originals.has(coords(p)))})).filter(c=>c.pointsToConnect.length&&((c.group!=="Supply"||process.env.INITIAL==="with-supplies")&&c.group!=="Storage"))
 if(!cons.length)continue
 const dimensions={...board,connections:cons,traceClearance:board.minTraceToPadEdgeClearance,viaToPadClearance:board.minViaEdgeToPadEdgeClearance,via:{padDiameter:board.minViaPadDiameter,holeDiameter:board.minViaHoleDiameter},fixedTraces:[]}
 const request={board:dimensions,bga,signalLayers:[0,1,2,3]},grid=new BgaRoutingGrid(request)
 if(!grid.fitsMemoryBudget())throw Error("Not a local component raster: "+JSON.stringify({part:part.name,pitch,cols:grid.columns,rows:grid.rows}))
 const copper=new BgaRoutingCopper(grid,dimensions),owner=new Map(cons.map((c,i)=>[c.name,i+1]))
 for(const t of [...prior,...generated])copper.markRoute(t.route,owner.get(t.connection_name)??-1)
 const terminals=cons.flatMap((c,i)=>c.pointsToConnect.map(p=>({connection:c,point:p,owner:i+1,width:grid.widthByConnectionName.get(c.name),cell:grid.getCell(p,p.layer==="bottom"?3:0),terminalId:p.pcb_port_id})))
 const options=terminals.map(t=>({t,...findTerminalEscape({terminal:t,countSites:true},copper)})).sort((a,b)=>a.count-b.count||b.distance-a.distance||a.t.terminalId.localeCompare(b.t.terminalId))
 const escaped=[],blocked=[],invalid=[],surface=[],sealed=[]
 for(const o of options){
   const t=o.t,owned=[...prior,...generated],state={...board,buses:[],connections:[t.connection],traces:owned}
   const checked=new RoutedBusCopper(state,owned),tested=[],reserved=[]
   let best
   const z=t.point.layer==="bottom"?3:0
   const validateEscape=process.env.INITIAL!=="plane-ports"
   const reachable=validateEscape?reachableCells(copper.wires.get(t.width),grid,t.owner,[0,1,2,3]):undefined
   if(process.env.INITIAL==="surface-access" && reachable[t.cell]){surface.push(t.terminalId);continue}
   while(reserved.length<128){
     const found=findTerminalEscape({terminal:t,countSites:false},copper)
     if(!found.escape)break
     const site=found.escape.viaSite
     reserved.push(site);copper.viaKeepout[site]=1
     if(reachable && ![0,1,2,3].some(layer=>layer!==z && reachable[layer*grid.layerSize+site])){
        sealed.push(t.terminalId)
        continue
     }
     const rawRoute=getReservedEscapeRoute({...t,...found.escape},copper)
     if(rawRoute[1]?.route_type==="wire" && rawRoute[0].layer===rawRoute[1].layer && Math.hypot(rawRoute[0].x-rawRoute[1].x,rawRoute[0].y-rawRoute[1].y)<1e-9)rawRoute.splice(1,1)
     const route=rawRoute.map(p=>p.route_type==="via"?{...p,layers:stack}:p)
     const trace={type:"pcb_trace",pcb_trace_id:"auto-bga-"+t.terminalId,connection_name:t.connection.name,route}
     const clashes=checked.conflicts(trace,owned),onBoard=checked.clearsBoard(trace),self=checked.isSelfShort(trace)
     if(clashes.length||!onBoard||self){
       if(tested.length===0){
        const detail=!onBoard?validateRoutedCopperDrc({inputSrj:checked.drcBoard,routedSrj:{...checked.drcBoard,traces:[trace]},clearance:checked.clearance,allowBlindAndBuriedVias:false}):undefined
        const reason=clashes.length?"trace":self?"self":"board"
        failReasons[reason]=(failReasons[reason]??0)+1
        if(failReasons[reason]<=4)console.log("REJECTED_FIRST_VIA",JSON.stringify({label:t.connection.label,site,reason,clashes:clashes.slice(0,3).map(q=>q.pcb_trace_id),issues:detail?.issues?.slice(0,2),route}).slice(0,2000))
       }
       tested.push(site);continue
     }
     const affected=process.env.INITIAL==="signals"?[]:checked.conflicts(trace,trunks).map(q=>q.connection_name)
     const cost=new Set(affected.filter(n=>!displaced.has(n))).size
     if(!best||cost<best.cost)best={trace,affected,cost}
     if(!affected.length)break
   }
   for(const site of reserved)copper.viaKeepout[site]=0
   if(!best){(tested.length?invalid:blocked).push(t.connection.label);continue}
   if(process.env.INITIAL==="crowded-pads" && best.affected.length===0)continue
   const trace=best.trace
   trace.route[0].start_pcb_port_id=t.terminalId
   for(const id of best.affected)displaced.add(id)
   copper.markRoute(trace.route,t.owner);generated.push(trace);escaped.push(t.terminalId)
 }
 const record={part:part.name,pitch,pads:terminals.length,clearInitially:options.filter(o=>o.count).length,escaped:escaped.length,surface:surface.length,rejectedSealedViaSites:sealed.length,blocked,invalid}
 reports.push(record);console.log("EARLY_NATIVE_BGA_EXITS",JSON.stringify(record))
}
const reusable=process.env.INITIAL==="signals"?[]:trunks.filter(t=>!displaced.has(t.connection_name))
console.log("STORAGE_OWNERS_PRESERVED",JSON.stringify({proposed:trunks.length,retained:reusable.length,displaced:[...displaced].map(n=>labels.get(n)),failReasons}))
save("fresh/automatic-escapes.json.gz",[...generated,...reusable])
console.log("AUTOMATIC_ESCAPES",generated.length)
