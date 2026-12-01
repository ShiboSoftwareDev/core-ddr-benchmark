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

const {unfinished,board:srj}=read("fresh/copper-components.json.gz"),all=srj.traces.slice(),stack=getCopperLayerNames(srj.layerCount)
const beforeIds=new Set(all.map(t=>t.pcb_trace_id))
let nextId=0
function nextPackageTraceId(){
 let id
 do{id="routed-package-exits-"+nextId++}while(beforeIds.has(id))
 beforeIds.add(id)
 return id
}
const raw=read("previous/after.json.gz")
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
   mask.viaKeepout[viaSite]=1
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
     const next=cost+step*(dir<4?1:Math.SQRT2)+(occupied&&(occupied.blocked[neighbour]||!occupied.edgeIsClear(id,dir))?1.2:0)
     if(grid.blocked[neighbour]||next>=costs[neighbour]-1e-9||!grid.edgeIsClear(id,dir))continue
     costs[neighbour]=next;prev[neighbour]=id;queue.push(neighbour,next,next+h(neighbour))
    }
    if(grid.viaBlocked[cell])continue
    for(let other=0;other<grid.layers.length;other++){
     const neighbour=other*grid.area+cell,next=cost+grid.viaCost+(occupied?.viaBlocked[cell]?3:0)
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

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const order=unfinished.slice().sort((a,b)=>a.pads.length-b.pads.length)
const added=[]
for(const row of order){
 const unions=new Map()
 const root=id=>{while(unions.has(id))id=unions.get(id);return id}
 const requested=[...new Set([...row.pads,...row.pours].map(a=>a.root))]
 const anchors=row.anchors.slice()
 const tried=new Set()
 for(let attempt=0;attempt<100;attempt++){
   const groups=new Map()
   for(const a of anchors){const r=root(a.root);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(a)}
   const needed=[...new Set(requested.map(root))].filter(r=>groups.has(r)),op=[]
   for(let i=0;i<needed.length;i++)for(let j=0;j<i;j++){
    const left=needed[i],right=needed[j],pairId=[left,right].sort((a,b)=>a-b).join("/")
    if(tried.has(pairId))continue
    const a=groups.get(left),b=groups.get(right)
    let lo=Infinity,best
    for(const p of a)for(const q of b){const d=dist(p,q);if(d<lo){lo=d;best=[p,q]}}
    if(best)op.push({left,right,lo,best,pairId,a,b})
   }
   const option=op.sort((a,b)=>a.lo-b.lo)[0]
   if(!option)break
   const {left,right,lo,best,pairId,a,b}=option
   tried.add(pairId)
   const nearest=(collection,target)=>collection.slice().sort((a,b)=>dist(a,target)-dist(b,target)).slice(0,50)
   const pair={name:row.owner,pointsToConnect:best,width:row.width,nominalTraceWidth:row.width}
   let t
   try{t=searchPair(pair,row.owner,nearest(a,best[1]),nearest(b,best[0]))}catch(e){console.log("GEOMETRY_BETWEEN_COMPONENTS",row.name,String(e))}
   if(!t)continue
   t.pcb_trace_id=nextPackageTraceId()
   t.connection_name=row.owner
   all.push(t);added.push(t);unions.set(left,right)
   for(const p of t.route){if(p.route_type==="wire")anchors.push({x:p.x,y:p.y,layer:p.layer,root:right});else anchors.push({x:p.x,y:p.y,layers:stack,root:right})}
   console.log("AUTOMATIC_COMPONENT_BRIDGE",JSON.stringify({name:row.name,remaining:new Set(requested.map(root)).size,span:lo,added:added.length}))
 }
}
console.log("ADDED_PHYSICAL_BRIDGES",added.length)
const captured=read("fresh/phase-2-input.json.gz"),buses=captured.buses.filter(b=>b.termination?.type!=="plane").map(b=>({...b,referenceConnectionNames:b.lengthMatchToConnectionNames??b.referenceConnectionNames})),names=new Set(buses.flatMap(b=>[...b.connectionNames,...b.referenceConnectionNames??[]]))
mkdirSync("next",{recursive:true})
const save=(p,v)=>writeFileSync(p,gzipSync(JSON.stringify(v)))
save("next/added.json.gz",added);save("next/after.json.gz",[...raw,...added])
save("fresh/phase-1-output.json.gz",{traces:[...raw,...added]})
save("fresh/phase-1-input.json.gz",{...captured,buses,connections:captured.connections.filter(c=>names.has(c.name))})
