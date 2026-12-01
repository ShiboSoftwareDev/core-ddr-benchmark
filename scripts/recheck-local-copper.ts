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

import {getRoutedLengthWindows} from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import {routedCopperLength} from "../bus-solver/lib/routed-copper-length"
import {shortenRoutedWireSpan} from "../bus-solver/lib/routed-bus-lengths/shorten-routed-wire-span"
import {busLengthReports} from "../bus-solver/lib/route-lengths"
const problem=read("guard/input.json.gz"),srj=problem.input,stack=getCopperLayerNames(srj.layerCount)
const relevant=JSON.parse(readFileSync("guard/chosen.json","utf8")).filter(r=>process.env.EXITS==="all"||r.net!=="GND")
const future=srj.traces.filter(t=>t.pcb_trace_id.startsWith("future-pad-"))
const keep=new Set(relevant.map(r=>r.via.x.toFixed(5)+"/"+r.via.y.toFixed(5)))
const fixed=srj.traces.filter(t=>!future.includes(t)||t.route.some(p=>p.route_type==="via"&&keep.has(p.x.toFixed(5)+"/"+p.y.toFixed(5))))
srj.traces=fixed
const routes=problem.routedTraces.slice()
const ruleByTrace=new Map(getRoutedLengthWindows(srj,routes).map(w=>[w.trace.pcb_trace_id,w]))
const physics=new RoutedBusCopper(srj,fixed)
let all=[]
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
   return [plain,...sites.filter(q=>!copper.hasConflict(q.escape,all)&&copper.clearsBoard(q.escape)).map(q=>({point:q.point,source:terminal,layers:stack.filter(z=>z!==terminal.layer),extra:Math.hypot(q.point.x-terminal.x,q.point.y-terminal.y)+srj.minViaPadDiameter}))]
 }))
 const attempts=[]
 let chosen
 if(common&&!copper.hasConflict(seed,all)&&!copper.hasConflict(seed,avoid)&&copper.clearsBoard(seed)) return seed
 for(const [padding,pitch] of [[1.5,1.5],[3,1.0],[5,.65]]){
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
    const route=startHand.extra?[wire(from,from.layer),wire(startHand.point,from.layer),grid.via(startHand.point,{from:from.layer,to:layer})]:[]
    for(const id of ids){
     const next=grid.layers[Math.floor(id/grid.area)],q=grid.point(id)
     if(next!==layer){route.push(...simplify(points).map(t=>wire(t,layer)),{...grid.via(q,{from:layer,to:next}),layers:stack,via_diameter:srj.minViaPadDiameter,via_hole_diameter:srj.minViaHoleDiameter});points=[];layer=next}
     points.push(q)
    }
    points.push(endHand.point);route.push(...simplify(points).map(t=>wire(t,layer)))
    if(endHand.extra)route.push(grid.via(endHand.point,{from:layer,to:to.layer}),wire(endHand.point,to.layer),wire(to,to.layer))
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

const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function* parts(t){
 for(let i=0;i<t.route.length;i++){
 const p=t.route[i],q=t.route[i+1]
 if(p.route_type==="via")yield [i,{...t,route:[p]}]
 if(p.route_type==="wire"&&q?.route_type==="wire"&&p.layer===q.layer)yield [i,{...t,route:[p,q]}]
 }
}
function* relocateVias(t){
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
function* bypass(t){
 const seg=split(t),bad=[...parts(seg)].filter(([i,atom])=>physics.hasConflict(atom,fixed)).map(([i])=>i)
 if(!bad.length)return
 const connection=srj.connections.find(o=>o.name===t.connection_name)
 for(const n of [1,2,4,8,16,32,64]){
  let i=Math.max(0,bad[0]-n),j=Math.min(seg.route.length-1,bad.at(-1)+1+n)
  while(i>0&&seg.route[i].route_type!=="wire")i--
  while(j<seg.route.length-1&&seg.route[j].route_type!=="wire")j++
  const from=seg.route[i],to=seg.route[j]
  if(!from.layer||!to.layer)continue
  const ends=[from,to].map(({x,y,layer})=>({x,y,layer}))
  const bridge=searchPair({...connection,pointsToConnect:ends},t.connection_name,[ends[0]],[ends[1]])
  if(!bridge)continue
  const route=tidy([...seg.route.slice(0,i),...bridge.route,...seg.route.slice(j+1)])
  Object.assign(route[0],{start_pcb_port_id:t.route[0].start_pcb_port_id})
  Object.assign(route.at(-1),{end_pcb_port_id:t.route.at(-1).end_pcb_port_id})
  yield {...t,route}
 }
}
const report=()=>{
 const issues=routes.flatMap(t=>{const w=ruleByTrace.get(t.pcb_trace_id),hits=physics.conflicts(t,[...fixed,...routes.filter(o=>o!==t)]);return hits.length||w&&!physics.isValidCarrier(w,t)?[{name:t.connection_name,contacts:hits.map(o=>o.pcb_trace_id),window:w&&physics.isValidCarrier(w,t)}]:[]})
 writeFileSync("remaining-count",String(issues.length));console.log("LOCAL_REPAIR_STATUS",JSON.stringify({issues:issues.length,nets:issues,future:fixed.filter(t=>future.includes(t)).length}))
 const save=(p,v)=>writeFileSync(p,gzipSync(JSON.stringify(v)))
 mkdirSync("repaired",{recursive:true});save("repaired/output.json.gz",{traces:[...fixed,...routes]});save("repaired/input.json.gz",srj);save("fresh/phase-1-output.json.gz",{traces:[...fixed,...routes]});save("fresh/phase-1-input.json.gz",srj)
}
report()
const order=routes.filter(t=>physics.hasConflict(t,fixed)||(ruleByTrace.has(t.pcb_trace_id)&&!physics.isValidCarrier(ruleByTrace.get(t.pcb_trace_id),t))).sort((a,b)=>physics.conflicts(a,fixed).length-physics.conflicts(b,fixed).length)
for(const initial of order){
 const index=routes.indexOf(initial),window=ruleByTrace.get(initial.pcb_trace_id)
 all=[...fixed,...routes.filter(t=>t!==initial)]
 let trials=0,best,bestError=Infinity
 for(const gen of [function*(t){yield t},relocateVias,bypass]){
  for (const candidate of gen(initial)){
   trials++
   if(physics.hasConflict(candidate,all)||!physics.clearsBoard(candidate)||physics.isSelfShort(candidate))continue
   if(!window||physics.isValidCarrier(window,candidate)){best=candidate;bestError=0;break}
   const mm=routedCopperLength(srj,candidate.route),deviation=Math.abs(mm-window.targetMm)
   if(deviation>=bestError)continue
   best=candidate;bestError=deviation
   const tune=mm<window.targetMm?physics.tune({window,trace:best,obstacles:all}):shortenRoutedWireSpan({input:srj,connection:window.connection,trace:best,obstacles:all,targetMm:window.targetMm})
   if(tune&&!physics.hasConflict(tune,all)&&physics.isValidCarrier(window,tune)){best=tune;bestError=0;break}
  }
  if(bestError===0)break
 }
 if(best)routes[index]=best
 console.log("LOCAL_CONTACT_REPAIR",initial.connection_name,JSON.stringify({trials,cleared:!!best,matched:bestError===0,error:bestError}));report()
}
