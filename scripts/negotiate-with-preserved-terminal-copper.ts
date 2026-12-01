import {localSignalSiteCandidates} from "../bus-solver/lib/reachable-signal-dogbones"
import {signalDogboneOptions} from "../bus-solver/lib/repair-bus-dogbones"
import {GridHeap} from "../bus-solver/lib/grid-heap"
import {LengthSearchGrid} from "../bus-solver/lib/routed-bus-lengths/length-search-grid"
import {simplify} from "../bus-solver/lib/geometry"
import {fixedCopper,clearanceToCopper} from "../bus-solver/lib/vector-scene"
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import {getCopperLayerNames} from "../bus-solver/node_modules/@tscircuit/fanout-solver"
import {signalWidth} from "../bus-solver/lib/repair-bus-dogbones"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())

const {unfinished,board:srj}=read("fresh/copper-components.json.gz"),stack=getCopperLayerNames(srj.layerCount)
let all=srj.traces.slice()
const beforeIds=new Set(all.map(t=>t.pcb_trace_id)),raw=read("previous/after.json.gz")
import {BgaRoutingGrid} from "../bga/lib/bga-escape-routing/BgaRoutingGrid"
import {BgaRoutingCopper} from "../bga/lib/bga-escape-routing/BgaRoutingCopper"
import {findTerminalEscape} from "../bga/lib/bga-escape-routing/findTerminalEscape"
import {getReservedEscapeRoute} from "../bga/lib/bga-escape-routing/getEscapedTraceRoute"
const groupedPads=Map.groupBy(srj.obstacles.filter(o=>o.componentId&&o.shape==="circle"),o=>o.componentId)
const packageByPad=new Map()
const cellKey=p=>p.x.toFixed(5)+"/"+p.y.toFixed(5)
for(const pads of groupedPads.values()){
 if(pads.length<20)continue
 const xs=[...new Set(pads.map(p=>+p.center.x.toFixed(5)))].sort((a,b)=>a-b)
 const gaps=xs.slice(1).map((x,i)=>+(x-xs[i]).toFixed(5)).filter(x=>x>.15)
 if(!gaps.length)continue
 const pitch=gaps.toSorted((a,b)=>gaps.filter(x=>x===b).length-gaps.filter(x=>x===a).length)[0]
 const component={pads,pitch}
 for(const p of pads)packageByPad.set(cellKey(p.center),component)
}
const exitCache=new Map()
function findPackageExits(terminal,connection,checked){
 const pkg=packageByPad.get(cellKey(terminal))
 if(!pkg)return []
 const cacheKey=terminal.pcb_port_id+"/"+connection.name
 const cached=exitCache.get(cacheKey)
 if(cached)return cached.filter(h=>!checked.hasConflict(h.trace,all))
 const {pads,pitch}=pkg
 const bounds=pads.reduce((b,p)=>({minX:Math.min(b.minX,p.center.x),maxX:Math.max(b.maxX,p.center.x),minY:Math.min(b.minY,p.center.y),maxY:Math.max(b.maxY,p.center.y)}),{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity})
 const routingPoints=[{x:bounds.minX,y:bounds.minY,layer:terminal.layer},{x:bounds.maxX,y:bounds.maxY,layer:terminal.layer}]
 const exits=[]
 const nominal=connection.nominalTraceWidth??connection.width??srj.minTraceWidth
 for(const width of new Set([nominal,srj.minTraceWidth])){
  const self={...connection,nominalTraceWidth:width,pointsToConnect:[terminal,...routingPoints]}
  const dims={...srj,connections:[self],traceClearance:srj.minTraceToPadEdgeClearance,viaToPadClearance:srj.minViaEdgeToPadEdgeClearance,via:{padDiameter:srj.minViaPadDiameter,holeDiameter:srj.minViaHoleDiameter},fixedTraces:[]}
  const grid=new BgaRoutingGrid({board:dims,bga:{center:pads[0].center,pitch},signalLayers:[0,1,2,3]})
  if(!grid.fitsMemoryBudget())continue
  const mask=new BgaRoutingCopper(grid,dims)
  for(const t of all)mask.markRoute(t.route,t.connection_name===connection.name?1:-1)
  const term={point:terminal,owner:1,width,terminalId:terminal.pcb_port_id,cell:grid.getCell(terminal,terminal.layer==="bottom"?grid.layerCount-1:0)}
  for(let tries=0;tries<64&&exits.length<8;tries++){
   const search=findTerminalEscape({terminal:term,countSites:false},mask)
   if(!search.escape)break
   const {viaSite}=search.escape
   const radius=process.env.APPROACH_MODE==="distinct-sites"?Math.max(1,Math.floor(srj.minViaPadDiameter*.46/grid.step)):0
   const x=viaSite%grid.columns,y=Math.floor(viaSite/grid.columns)
   for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
    if(dx*dx+dy*dy>radius*radius||x+dx<0||x+dx>=grid.columns||y+dy<0||y+dy>=grid.rows)continue
    mask.viaKeepout[viaSite+dy*grid.columns+dx]=1
   }
   const route=getReservedEscapeRoute({...term,...search.escape},mask)
   if(route[0]?.layer===route[1]?.layer && Math.hypot(route[0].x-route[1].x,route[0].y-route[1].y)<1e-9)route.splice(1,1)
   const via=route.find(p=>p.route_type==="via")
   if(!via)continue
   via.layers=stack
   const trace={type:"pcb_trace",pcb_trace_id:"escape-"+terminal.pcb_port_id,connection_name:connection.name,route}
   if(checked.hasConflict(trace,all)||!checked.clearsBoard(trace)||checked.isSelfShort(trace))continue
   if(exits.some(e=>Math.hypot(e.point.x-via.x,e.point.y-via.y)<srj.minViaPadDiameter/2))continue
   const prefix=route.slice(0,route.indexOf(via))
   let extra=srj.minViaPadDiameter
   for(let j=1;j<prefix.length;j++)extra+=Math.hypot(prefix[j].x-prefix[j-1].x,prefix[j].y-prefix[j-1].y)
   exits.push({point:via,source:terminal,layers:stack.filter(z=>z!==terminal.layer),extra,approach:prefix,trace})
  }
  if(exits.length)break
 }
 exitCache.set(cacheKey,exits)
 if(exits.length)console.log("PACKAGE_EXIT",connection.name,terminal.pcb_port_id,exits[0].approach[0].width,exits[0].extra)
 return exits
}

let penalty=1.2
function searchPair(pair,owner,starts,goals,avoid=[]){
 const [from,to]=pair.pointsToConnect
 const endLayers=p=>p.layer?[p.layer]:p.layers
 const common=endLayers(from).find(z=>endLayers(to).includes(z))
 const terminals=[from,to].map(p=>({...p,layer:common??endLayers(p)[0]}))
 const connection={...pair,name:owner,pointsToConnect:terminals}
 const state={...srj,buses:[],connections:[connection],traces:all}
 const copper=new RoutedBusCopper(state,all)
 const width=signalWidth(state,connection)
 const span=Math.hypot(to.x-from.x,to.y-from.y)
 const wire=(p,layer)=>({route_type:"wire",x:p.x,y:p.y,width,layer})
 const seed={type:"pcb_trace",pcb_trace_id:"astar-"+pair.name,connection_name:owner,route:terminals.map(p=>wire(p,terminals[0].layer))}
 const window={connection,trace:seed,from:terminals[0],to:terminals[1],initialMm:span,targetMm:span,minMm:0,maxMm:Infinity,allowedLayers:srj.allowedLayers??stack}
 const handed=[starts,goals].map((group,index)=>group.flatMap(terminal=>{
   const plain={point:terminal,layers:endLayers(terminal),source:terminal,extra:0}
   if(!terminal.layer||!terminal.pcb_port_id)return [plain]
   const target=stack.find(z=>z.startsWith("inner")&&z!==terminal.layer)
   if(!target)return [plain]
   const inputConnection={...connection,pointsToConnect:[terminal,{...terminals[1-index],layer:target}]}
   const opts=signalDogboneOptions(state,new Map([[owner,target]]))
   const [sites]=localSignalSiteCandidates(state,inputConnection,opts)
   return [plain,...findPackageExits(terminal,connection,copper),...sites.filter(q=>!copper.hasConflict(q.escape,all)&&copper.clearsBoard(q.escape)).map(q=>({point:q.point,source:terminal,layers:stack.filter(z=>z!==terminal.layer),extra:Math.hypot(q.point.x-terminal.x,q.point.y-terminal.y)+srj.minViaPadDiameter}))]
 }))
 const attempts=[]
 let chosen
 if(common&&!copper.hasConflict(seed,all)&&!copper.hasConflict(seed,avoid)&&copper.clearsBoard(seed)) return seed
 for(const [padding,pitch] of [[4,2],[10,1.05],[24,.75]]){
   const step=copper.pitch(pitch)
   const grid=new LengthSearchGrid({input:state,window:{...window,targetMm:span+padding},trace:seed,obstacles:all,step})
   const occupied=avoid.length?new LengthSearchGrid({input:state,window:{...window,targetMm:span+padding},trace:seed,obstacles:[...all,...avoid],step}):undefined
   const ends=(launches)=>{
    const nodes=new Map()
    for(const launch of launches){
    const terminal=launch.point
    const cx=Math.round((terminal.x-grid.origin.x)/step),cy=Math.round((terminal.y-grid.origin.y)/step)
    for(const name of launch.layers){
     const z=grid.layers.indexOf(name)
     if(z<0)continue
     for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
      const x=cx+dx,y=cy+dy
      if(x<0||x>=grid.columns||y<0||y>=grid.rows)continue
      const id=z*grid.area+y*grid.columns+x
      if(grid.blocked[id])continue
      const q=grid.point(id)
      const cost=launch.extra+Math.hypot(q.x-terminal.x,q.y-terminal.y)
      if(cost<(nodes.get(id)?.cost??Infinity)&&grid.scenes[z].visible(terminal,q))nodes.set(id,{cost,launch})
     }
    }
    }
    return nodes
   }
   const start=ends(handed[0]),end=ends(handed[1])
   const bounds=goals.reduce((b,p)=>({minX:Math.min(b.minX,p.x),maxX:Math.max(b.maxX,p.x),minY:Math.min(b.minY,p.y),maxY:Math.max(b.maxY,p.y)}),{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity})
   const h=id=>{const q=grid.point(id),dx=Math.max(0,bounds.minX-q.x,q.x-bounds.maxX),dy=Math.max(0,bounds.minY-q.y,q.y-bounds.maxY);return Math.max(dx,dy)+(Math.SQRT2-1)*Math.min(dx,dy)}
   const costs=new Float64Array(grid.size).fill(Infinity),prev=new Int32Array(grid.size).fill(-2)
   const queue=new GridHeap(grid.size)
   for(const [id,{cost}] of start){costs[id]=cost;prev[id]=-1;queue.push(id,cost,cost+h(id))}
   let expanded=0,found=-1
   while(queue.length&&end.size){
    queue.pop();const id=queue.id,cost=queue.g
    if(cost>costs[id]+1e-8)continue
    expanded++
    if(end.has(id)){found=id;break}
    const cell=id%grid.area,z=Math.floor(id/grid.area),x=cell%grid.columns,y=Math.floor(cell/grid.columns)
    for(let dir=0;dir<8;dir++){
     const neighbour=id+grid.offsets[dir],k=neighbour%grid.area
     if(neighbour<z*grid.area||neighbour>=(z+1)*grid.area||Math.abs(k%grid.columns-x)>1||Math.abs(Math.floor(k/grid.columns)-y)>1)continue
     const next=cost+step*(dir<4?1:Math.SQRT2)+(occupied&&(occupied.blocked[neighbour]||!occupied.edgeIsClear(id,dir))?penalty:0)
     if(grid.blocked[neighbour]||next>=costs[neighbour]-1e-9||!grid.edgeIsClear(id,dir))continue
     costs[neighbour]=next;prev[neighbour]=id;queue.push(neighbour,next,next+h(neighbour))
    }
    if(grid.viaBlocked[cell])continue
    for(let other=0;other<grid.layers.length;other++){
     const neighbour=other*grid.area+cell,next=cost+grid.viaCost+(occupied?.viaBlocked[cell]?penalty*2.5:0)
     if(grid.blocked[neighbour]||next>=costs[neighbour]-1e-9)continue
     costs[neighbour]=next;prev[neighbour]=id;queue.push(neighbour,next,next+h(neighbour))
    }
   }
   const a={sites:handed.map(o=>o.length),pitch,padding,expanded,starts:start.size,ends:end.size,found:found>=0}
   if(found>=0) {
    const ids=[];for(let id=found;id>=0;id=prev[id])ids.push(id)
    ids.reverse()
    const startHand=start.get(ids[0]).launch,endHand=end.get(found).launch
    const from=startHand.source,to=endHand.source
    let layer=grid.layers[Math.floor(ids[0]/grid.area)],points=[startHand.point]
    const route=startHand.extra?[...(startHand.approach??[wire(from,from.layer),wire(startHand.point,from.layer)]),{...grid.via(startHand.point,{from:from.layer,to:layer}),layers:stack}]:[]
    for(const id of ids){
     const next=grid.layers[Math.floor(id/grid.area)],q=grid.point(id)
     if(next!==layer){route.push(...simplify(points).map(t=>wire(t,layer)),{...grid.via(q,{from:layer,to:next}),layers:stack,via_diameter:srj.minViaPadDiameter,via_hole_diameter:srj.minViaHoleDiameter});points=[];layer=next}
     points.push(q)
    }
    points.push(endHand.point);route.push(...simplify(points).map(t=>wire(t,layer)))
    if(endHand.extra)route.push({...grid.via(endHand.point,{from:layer,to:to.layer}),layers:stack},...(endHand.approach?.toReversed()??[wire(endHand.point,to.layer),wire(to,to.layer)]))
    const candidate={...seed,route}
    const actualWindow={...window,from:{...from,layer:route[0].layer},to:{...to,layer:route.at(-1).layer}}
    a.conflicts=copper.conflicts(candidate,all).map(t=>t.pcb_trace_id)
    a.board=copper.clearsBoard(candidate);a.self=copper.isSelfShort(candidate);a.path=copper.meetsWindow(actualWindow,candidate)
    if(!a.conflicts.length&&a.board&&!a.self&&a.path)chosen=candidate
   }
   attempts.push(a)
   if(chosen)break
   if(!start.size||!end.size){
    if(false){
     const nearby=(t)=>fixedCopper({...state,traces:all}).filter(o=>endLayers(t).includes(o.layer)&&clearanceToCopper(t,t,o)<width/2+copper.clearance).map(o=>({layer:o.layer,owners:o.owners.slice(0,8)})).slice(0,9)
     console.log("PAD_COPPER",pair.name,JSON.stringify({from,to,a:nearby(from),b:nearby(to)}))
    }
   }
 }

 if(!chosen && process.env.DETAIL){
 const brief=p=>({x:p.x,y:p.y,l:p.layer??p.layers,id:p.pcb_port_id})
 console.log('POWER_SEARCH_BLOCKED',pair.name,JSON.stringify({from:brief(from),to:brief(to),width,attempts}).slice(0,1900))
 }
 return chosen
}

import {getFullConnectivityMapFromCircuitJson} from "../checks/node_modules/circuit-json-to-connectivity-map"
const circuit=read("fresh/stitch-input.json.gz"),layout=read("circuits/icepi-sbc.json.gz")
const map=getFullConnectivityMapFromCircuitJson(circuit)
const root=id=>map.getNetConnectedToId(id)??id
const source=new Map(circuit.filter(e=>e.type==="source_net").map(n=>[root(n.source_net_id),n]))
const designs=new Map(layout.nets.map(n=>[n.selectorName,n]))
const endpoints=new Map()
for(const p of circuit.filter(n=>n.type==="pcb_port")){
 const net=source.get(root(p.pcb_port_id)),info=net&&designs.get(net.name)
 if(!info||info.pins.length<2||info.name.startsWith("/DDR3/")||info.name==="GND")continue
 const row=endpoints.get(net.source_net_id)??{name:net.source_net_id,label:info.name,width:info.width,nominalTraceWidth:info.width,pointsToConnect:[]}
 const layers=p.layers?.length?p.layers:[p.layer??"top"]
 const point={x:p.x,y:p.y,pcb_port_id:p.pcb_port_id,...(layers.length===1?{layer:layers[0]}:{layers})}
 if(!row.pointsToConnect.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<1e-7&&JSON.stringify(q.layers??q.layer)===JSON.stringify(point.layers??point.layer)))row.pointsToConnect.push(point)
 endpoints.set(row.name,row)
}
const movableOwners=new Set([...endpoints].filter(([k,row])=>row.pointsToConnect.length===2&&!layout.pours.some(p=>designs.get(p.selectorName)?.name===row.label)).map(([k])=>k))
const ids=new Set(all.map(t=>t.pcb_trace_id))
let serial=0
function freshId(prefix){let id;do{id=prefix+serial++}while(ids.has(id));ids.add(id);return id}

const approachByOwner=new Map()
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function inReverse(route) {
 return route.toReversed().map(p=>p.route_type==="via"?{...p,from_layer:p.to_layer,to_layer:p.from_layer}:{...p,start_pcb_port_id:p.end_pcb_port_id,end_pcb_port_id:p.start_pcb_port_id})
}
function describePadApproach(port,trace,pkg){
 let route
 if(gap(port,trace.route[0])<1e-6)route=trace.route
 else if(gap(port,trace.route.at(-1))<1e-6)route=inReverse(trace.route)
 else return
 if(route[0].route_type!=="wire"||route[0].layer!==port.layer)return
 const prefix=[route[0]]
 let anchor=port
 for(const p of route.slice(1)){
  if(p.route_type==="via"){
   prefix.push(p,{route_type:"wire",x:p.x,y:p.y,width:prefix[0].width,layer:p.to_layer})
   anchor={x:p.x,y:p.y,layers:stack};break
  }
  const previous=prefix.at(-1),length=gap(p,previous),limit=3*pkg.pitch
  if(length>2e-8&&gap(p,port)>limit){
   const amount=Math.max(0,Math.min(1,(limit-gap(previous,port))/length))
   if(amount>1e-4)prefix.push({...previous,x:previous.x+amount*(p.x-previous.x),y:previous.y+amount*(p.y-previous.y)})
   const q=prefix.at(-1);anchor={x:q.x,y:q.y,layer:q.layer};break
  }
  prefix.push(p);anchor={x:p.x,y:p.y,layer:p.layer}
 }
 if(prefix.length<2||gap(anchor,port)<1e-6)return
 const fragment={...trace,pcb_trace_id:freshId("reserved-pad-approach-"),route:prefix}
 return {anchor,fragment}
}
for(const owner of movableOwners){
 const connection=endpoints.get(owner)
 const pads=connection.pointsToConnect.map(port=>{
  const pkg=packageByPad.get(cellKey(port)),paths=[]
  if(pkg&&port.layer)for(const trace of all.filter(t=>t.connection_name===owner)){
   const entry=describePadApproach(port,trace,pkg)
   if(entry)paths.push(entry)
  }
  return paths
 })
 approachByOwner.set(owner,pads)
}
const protectedFor=owners=>[...owners].flatMap(owner=>(approachByOwner.get(owner)??[]).flat().map(a=>a.fragment))
console.log("PADS_WITH_REUSABLE_COPPER",JSON.stringify({owners:approachByOwner.size,approaches:[...approachByOwner.values()].flat(2).length}))

const expected=new Set(JSON.parse(readFileSync("open-names.json","utf8")))
const rows=unfinished.filter(row=>expected.has(row.name)&&endpoints.has(row.owner))
let accepted=0
const selected=new Set(),failed=[]
function publish(){
 mkdirSync("next",{recursive:true})
 const save=(p,v)=>writeFileSync(p,gzipSync(JSON.stringify(v)))
 save("next/after.json.gz",all)
 save("fresh/phase-1-output.json.gz",{traces:all})
 save("fresh/phase-1-input.json.gz",read("model/input.json.gz"))
}
const safe=(...args)=>{try{return searchPair(...args)}catch(e){console.log("REGIONAL_ERROR",String(e));return undefined}}
function routeFromPads(row,others=[]){
 exitCache.clear()
 const paths=approachByOwner.get(row.name)??[[],[]]
 const ends=row.pointsToConnect.map((port,i)=>[...paths[i].map(v=>v.anchor),port])
 return safe({...row,pointsToConnect:ends.map(v=>v[0])},row.name,ends[0],ends[1],others)
}
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function* parts(t){
 for(let i=0;i<t.route.length;i++){
 const p=t.route[i],q=t.route[i+1]
 if(p.route_type==="via")yield [i,{...t,route:[p]}]
 if(p.route_type==="wire"&&q?.route_type==="wire"&&p.layer===q.layer)yield [i,{...t,route:[p,q]}]
 }
}
function* relocateVias(t,physics,fixed){
 for(const [i,part] of parts(t)){
 const via=t.route[i]
 if(via.route_type!=="via"||!physics.hasConflict(part,fixed))continue
 for(let h=1;h<=12;h++)for(let k=0;k<24;k++){
  const a=k*Math.PI/12,dx=Math.cos(a)*h*.075,dy=Math.sin(a)*h*.075
  const route=t.route.map((p,j)=>Math.abs(j-i)<=3&&d(p,via)<1e-7?{...p,x:p.x+dx,y:p.y+dy}:p)
  yield {...t,route}
 }
 }
}
const subpoint=(p,q,f)=>({...p,x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f})
function split(t){
 const route=[]
 for(let i=0;i<t.route.length;i++){
  const p=t.route[i],q=t.route[i+1];route.push(p)
  if(p.route_type!=="wire"||q?.route_type!=="wire"||p.layer!==q.layer)continue
  const n=Math.ceil(d(p,q)/.45)
  for(let k=1;k<n;k++)route.push(subpoint(p,q,k/n))
 }
 return {...t,route}
}
function tidy(route){
 const result=[]
 let group=[]
 const flush=()=>{if(group.length){result.push(...simplify(group).map(p=>({...group[0],x:p.x,y:p.y})));group=[]}}
 for(const p of route){
  if(p.route_type!=="wire"){flush();result.push(p);continue}
  if(group.length&&p.layer!==group[0].layer)flush()
  group.push(p)
 }
 flush()
 return result
}
function* bypass(t,physics,fixed){
 const seg=split(t),bad=[...parts(seg)].filter(([i,atom])=>physics.hasConflict(atom,fixed)).map(([i])=>i)
 if(!bad.length)return
 const connection=endpoints.get(t.connection_name)
 for(const n of [1,2,4,8,16,32]){
  let i=Math.max(0,bad[0]-n),j=Math.min(seg.route.length-1,bad.at(-1)+1+n)
  while(i>0&&seg.route[i].route_type!=="wire")i--
  while(j<seg.route.length-1&&seg.route[j].route_type!=="wire")j++
  const from=seg.route[i],to=seg.route[j]
  if(!from.layer||!to.layer)continue
  const ends=[from,to].map(({x,y,layer})=>({x,y,layer}))
  const bridge=safe({...connection,pointsToConnect:ends},t.connection_name,[ends[0]],[ends[1]])
  if(!bridge)continue
  const route=tidy([...seg.route.slice(0,i),...bridge.route,...seg.route.slice(j+1)])
  Object.assign(route[0],{start_pcb_port_id:t.route[0].start_pcb_port_id})
  Object.assign(route.at(-1),{end_pcb_port_id:t.route.at(-1).end_pcb_port_id})
  yield {...t,route}
 }
}

function relocateOnlyConflictingCopper(saved,candidate,hit,owner){
 const changed=[]
 const validator=new RoutedBusCopper({...srj,buses:[],connections:[endpoints.get(owner)]},[])
 let items=[...saved,candidate]
 const conflicts=validator.conflicts(candidate,saved).filter(t=>hit.has(t.connection_name))
 for(const original of conflicts){
  all=items.filter(t=>t!==original);exitCache.clear()
  let placed
  for(const find of [relocateVias,bypass]){
   for(const v of find(original,validator,[candidate,...changed])){
    if(!validator.hasConflict(v,all)&&validator.clearsBoard(v)&&!validator.isSelfShort(v)){placed=v;break}
   }
   if(placed)break
  }
  if(!placed)return null
  items[items.indexOf(original)]=placed
  changed.push(placed)
 }
 if(validator.hasConflict(candidate,items.filter(v=>v!==candidate)))return null
 return items
}
publish()
const difficult=new Map()
const order=rows.toSorted((a,b)=>a.anchors.length-b.anchors.length)
for(const row of order){
 const request=endpoints.get(row.owner),saved=all.slice(),own=row.owner
 const softOwners=new Set([...movableOwners].filter(k=>k!==own&&!selected.has(k)&&!rows.some(r=>r.owner===k)))
 // Update the retained geometry after any earlier commit in this routing pass.
 for(const k of softOwners){
  const pads=endpoints.get(k).pointsToConnect.map(port=>{
   const pkg=packageByPad.get(cellKey(port))
   return pkg&&port.layer?saved.filter(t=>t.connection_name===k).map(t=>describePadApproach(port,t,pkg)).filter(Boolean):[]
  })
  approachByOwner.set(k,pads)
 }
 const soft=saved.filter(t=>softOwners.has(t.connection_name)),hard=saved.filter(t=>!softOwners.has(t.connection_name))
 const reservations=protectedFor(softOwners)
 const copper=new RoutedBusCopper({...srj,buses:[],connections:[request]},hard)
 const u=[...new Set(row.pads.map(p=>p.root))]
 if(u.length<2)continue
 const pairs=[]
 for(const [i,a] of row.pads.entries())for(const b of row.pads.slice(0,i))if(a.root!==b.root)pairs.push([a,b])
 const nearest=pairs.toSorted((a,b)=>d(a[0],a[1])-d(b[0],b[1]))[0]
 if(!nearest)continue
 const ends=nearest.map((p,i)=>row.anchors.filter(a=>a.root===p.root).sort((a,b)=>d(a,nearest[1-i])-d(b,nearest[1-i])).slice(0,75))
 let success=false,any=false
 const tests=[{hard:saved,avoid:[]},...([.45,1.2,4,20].map(cost=>({hard:[...hard,...reservations],avoid:soft,cost})))]
 const foundSets=new Set()
 for(const branch of tests){
  penalty=branch.cost??1.2;all=branch.hard.slice();exitCache.clear()
  const goal={...request,pointsToConnect:[ends[0][0],ends[1][0]]}
  const candidate=safe(goal,own,ends[0],ends[1],branch.avoid)
  if(!candidate)continue
  any=true
  const hit=new Set(copper.conflicts(candidate,soft).map(t=>t.connection_name))
  const key=[...hit].sort().join("/");if(foundSets.has(key))continue;foundSets.add(key)
  console.log("TWO_PAD_BLOCKED_BY",JSON.stringify({net:row.name,count:hit.size,other:[...hit].map(k=>endpoints.get(k).label)}))
  if(hit.size>12)continue
  const untouched=saved.filter(t=>!hit.has(t.connection_name))
  candidate.pcb_trace_id=freshId("negotiated-open-branch-")
  const rerouted=relocateOnlyConflictingCopper(saved,candidate,hit,own)
  if(rerouted){
   all=rerouted;accepted++;selected.add(own);success=true
   console.log("COMPLETED_WITH_LOCAL_COPPER_REPAIR",row.name,hit.size)
   publish();break
  }
  if(hit.size>6)continue
  const owners=[...hit].sort((a,b)=>(difficult.get(b)??0)-(difficult.get(a)??0))
  for(const seq of [owners,owners.toReversed()]){
   all=[...untouched,...protectedFor(hit),candidate];let ok=true
   for(const [k,owner] of seq.entries()){
    const connection=endpoints.get(owner)
    const moved=routeFromPads(connection)
    if(!moved){difficult.set(owner,(difficult.get(owner)??0)+1);ok=false;break}
    moved.pcb_trace_id=freshId("rerouted-displaced-branch-")
    all.push(moved)
   }
   if(ok){success=true;break}
  }
  if(success){selected.add(own);accepted++;console.log("CONNECTED_WITH_TWO_PAD_REROUTE",row.name,hit.size);publish();break}
 }
 if(!success){all=saved;failed.push({name:row.name,withRelaxedCopper:any})}
}
console.log("NEGOTIATED_FULL_BOARD",JSON.stringify({requested:rows.length,accepted,failed,mostDifficult:[...difficult.entries()].sort((a,b)=>b[1]-a[1]).map(([n,c])=>[endpoints.get(n)?.label,c])}))
publish()
