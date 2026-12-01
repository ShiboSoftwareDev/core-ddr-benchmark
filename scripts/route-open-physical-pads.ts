import {localSignalSiteCandidates} from "../bus-solver/lib/reachable-signal-dogbones"
import {signalDogboneOptions} from "../bus-solver/lib/repair-bus-dogbones"
import {GridHeap} from "../bus-solver/lib/grid-heap"
import {LengthSearchGrid} from "../bus-solver/lib/routed-bus-lengths/length-search-grid"
import {simplify} from "../bus-solver/lib/geometry"
import {fixedCopper,clearanceToCopper} from "../bus-solver/lib/vector-scene"
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "@tscircuit/capacity-autorouter"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import {getCopperLayerNames} from "../bus-solver/node_modules/@tscircuit/fanout-solver"
import {signalWidth} from "../bus-solver/lib/repair-bus-dogbones"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())

const srj=read("fresh/current-input.json.gz"),raw=read("result/after.json.gz"),rails=read("result/remaining-rails.json.gz"),inputRows=read("prepared/remaining.json.gz"),rows=inputRows.filter(r=>r.group!=="Supply").map(r=>({...r,anchors:[...r.conn.pointsToConnect,...(r.connectedVias??[])]})).concat(rails)
const physicalInput=srj,physicalCircuit=read("fresh/circuit.json.gz"),physicalLayout=read("circuits/icepi-sbc.json.gz")
const physicalGraphics=JSON.parse(readFileSync(process.cwd().endsWith("/checks")?"../fresh/physical-graphics.json":"fresh/physical-graphics.json","utf8"))
const more=physicalGraphics.flatMap((g,i)=>g.path.slice(1).map((b,j)=>({type:"pcb_trace",pcb_trace_id:"component-graphic-"+i+"-"+j,connection_name:"@fabricated-graphic-"+i,route:[g.path[j],b].map(p=>({...p,layer:g.layer,route_type:"wire",width:g.width}))})))
const holes=physicalCircuit.filter(e=>e.type==="pcb_hole")
const holeRule=physicalLayout.designRules?.min_hole_clearance??physicalLayout.rules?.min_hole_clearance??0.2
const difference=Math.max(0,holeRule-(physicalInput.minTraceToPadEdgeClearance??0))
for(const hole of holes){
 const width=hole.hole_diameter??hole.hole_width??hole.diameter??hole.width
 const height=hole.hole_height??hole.height??width
 if(!(width>0&&height>0))continue
 physicalInput.obstacles.push({type:"hole",shape:width===height?"circle":"rect",center:{x:hole.x,y:hole.y},width:width+2*difference,height:height+2*difference,ccwRotationDegrees:hole.ccw_rotation??0,layers:["top","inner1","inner2","bottom"],connectedTo:[]})
}
console.log("SCENE_PHYSICAL_COPPER",JSON.stringify({graphics:physicalGraphics.length,holes:holes.length,holeRule,ruleGroups:Object.keys(physicalLayout).filter(k=>k.toLowerCase().includes("rule")),hole:holes[0]}))

const map=(new Pipeline({...srj,connections:[...srj.connections,...rows.map(r=>r.conn)]})).connMap,net=id=>map.getNetConnectedToId(id)??id,alias=new Map(rows.map(r=>[net(r.conn.name),r.conn.name]))
const stack=getCopperLayerNames(srj.layerCount)
srj.obstacles=srj.obstacles.map(o=>({...o,connectedTo:[...new Set([...o.connectedTo,...o.connectedTo.map(id=>alias.get(net(id))??id)])]}))
const all=raw.map(t=>({...t,connection_name:alias.get(net(t.connection_name))??t.connection_name,route:t.route.map(q=>q.route_type==="via"?{...q,layers:stack}:q)}))
all.push(...more)
const newRoutes=[],report=[],unfinished=[],pairByRoute=new Map(),started=Date.now()
const nativeDroplets=read("result/generated-processor.json.gz")
function searchPair(pair,owner,avoid=[]){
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
 const handed=[from,to].map((terminal,index)=>{
   const plain={point:terminal,layers:endLayers(terminal),source:terminal,extra:0}
   if(!terminal.layer||!terminal.pcb_port_id)return [plain]
   const target=stack.find(z=>z.startsWith("inner")&&z!==terminal.layer)
   if(!target)return [plain]
   const inputConnection={...connection,pointsToConnect:[terminal,{...terminals[1-index],layer:target}]}
   const opts=signalDogboneOptions(state,new Map([[owner,target]]))
   const [sites]=localSignalSiteCandidates(state,inputConnection,opts)
   return [plain,...sites.filter(q=>!copper.hasConflict(q.escape,all)&&copper.clearsBoard(q.escape)).map(q=>({point:q.point,source:terminal,layers:stack.filter(z=>z!==terminal.layer),extra:Math.hypot(q.point.x-terminal.x,q.point.y-terminal.y)+srj.minViaPadDiameter}))]
 })
 const attempts=[]
 let chosen
 if(common&&!copper.hasConflict(seed,all)&&!copper.hasConflict(seed,avoid)&&copper.clearsBoard(seed)) return seed
 for(const [padding,pitch] of [[4,2],[10,1.05],[20,0.75]]){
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
   const h=id=>{const q=grid.point(id),dx=Math.abs(q.x-to.x),dy=Math.abs(q.y-to.y);return Math.max(dx,dy)+(Math.SQRT2-1)*Math.min(dx,dy)}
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
const span=r=>Math.max(...r.anchors.map(a=>a.x))-Math.min(...r.anchors.map(a=>a.x))+Math.max(...r.anchors.map(a=>a.y))-Math.min(...r.anchors.map(a=>a.y))
const score=r=>(r.group?0:1e4)+(process.env.INITIAL==="processor-first"?(r.group==="Peripheral signals"?400:0):0)+span(r)
for(const row of rows.toSorted((a,b)=>score(a)-score(b))){
 const groups=new Map(),root=x=>{let k=x;while(groups.has(k))k=groups.get(k);return k}
 const unique=new Map(row.anchors.map(p=>[[p.x.toFixed(6),p.y.toFixed(6),p.layer??p.layers?.join("/")].join(","),p]))
 const anchors=[...unique.values()],pairs=[]
 for(let i=0;i<anchors.length;i++)for(let j=0;j<i;j++){
  const a=anchors[i],b=anchors[j]
  if(a.root!==b.root)pairs.push({a,b,d:Math.hypot(a.x-b.x,a.y-b.y)})
 }
 pairs.sort((a,b)=>a.d-b.d)
 const failures=new Map(),seen=new Set()
 let attempts=0,routed=0
 const maxTries=row.group?24:85
 for(const {a,b,d} of pairs){
  const left=root(a.root),right=root(b.root)
  if(left===right)continue
  const pairKey=[left,right].sort().join("|")
  if((failures.get(pairKey)??0)>=4)continue
  if(attempts>=maxTries||Date.now()-started>83*60e3)break
  attempts++
  const pair={...row.conn,name:row.conn.name+"-region-"+attempts,pointsToConnect:[a,b]}
  let track
  try{track=searchPair(pair,row.conn.name)}catch(e){console.log("PAIR_EXCEPTION",row.name,pair.name,String(e))}
  if(!track){failures.set(pairKey,(failures.get(pairKey)??0)+1);continue}
  track.pcb_trace_id="routed-island-"+newRoutes.length
  track.connection_name=row.conn.name
  all.push(track);newRoutes.push(track);pairByRoute.set(track,{pair,owner:row.conn.name});groups.set(left,right);routed++
  console.log("ROUTED_POWER_ISLAND",row.name,attempts,d.toFixed(2),newRoutes.length)
 }
 if(row.group && pairs.some(p=>root(p.a.root)!==root(p.b.root)))unfinished.push({row,root,groups,pairs})
 const remaining=new Set(anchors.map(a=>root(a.root)))
 report.push({name:row.name,group:row.group??'Supply',attempts,routed,groupsLeft:remaining.size})
 console.log("POWER_REGION_RESULT",JSON.stringify(report.at(-1)))
 mkdirSync("downstream",{recursive:true})
 writeFileSync("downstream/generated-processor.json.gz",gzipSync(JSON.stringify([...nativeDroplets,...newRoutes])))
 writeFileSync("downstream/after.json.gz",gzipSync(JSON.stringify([...raw,...newRoutes])))
 writeFileSync("downstream/rails.json",JSON.stringify(report))
}

const peerCounts={},possible=[],baseOwner=new Set(read("fresh/phase-5-input.json.gz").traces.map(t=>t.pcb_trace_id))
let improvement=0
const layerType=t=>t.pcb_trace_id.startsWith("routed-island-")?"ordinary":t.pcb_trace_id.startsWith("plane-island-")?"plane":t.pcb_trace_id.startsWith("auto-bga-")?"bga":baseOwner.has(t.pcb_trace_id)?"existing":"storage"
const replaceAll=t=>all.splice(0,all.length,...t)
for(const {row,root,groups,pairs} of unfinished){
 const seen=new Map()
 for(const p of pairs){
  const left=root(p.a.root),right=root(p.b.root)
  if(left===right)continue
  const key=[left,right].sort().join("|")
  if((seen.get(key)??0)>=2)continue
  seen.set(key,(seen.get(key)??0)+1)
  const pair={...row.conn,name:row.conn.name+"-resolve-"+seen.size,pointsToConnect:[p.a,p.b]},owner=row.conn.name
  const snapshot=all.slice()
  let handled=false
  const modes=process.env.INITIAL==="negotiated"?["ordinary"]:["ordinary","placement","source"]
  for(const mode of modes){
   const canRemove=t=>mode==="ordinary"?pairByRoute.has(t):mode==="placement"?layerType(t)!=="existing":true
   const soft=all.filter(canRemove),hard=all.filter(t=>!canRemove(t))
   replaceAll(hard)
   let candidate
   try{candidate=searchPair(pair,owner,mode==="source"?[]:soft)}catch(e){console.log("RELAXED_SEARCH_FAILED",String(e))}
   replaceAll(snapshot)
   if(!candidate)continue
   const ledger=new RoutedBusCopper({...srj,buses:[],connections:[row.conn]},snapshot)
   const conflicts=ledger.conflicts(candidate,soft)
   const kinds=conflicts.reduce((out,t)=>{const type=layerType(t);out[type]=(out[type]??0)+1;return out},{})
   console.log("CAUSE_OF_DISCONNECTION",JSON.stringify({net:row.name,mode,kinds,contacts:conflicts.slice(0,6).map(t=>[t.pcb_trace_id,t.connection_name])}))
   possible.push({name:row.name,mode,kinds})
   if(process.env.INITIAL!=="negotiated"||conflicts.length>6)break
   const conflictSet=new Set(conflicts)
   candidate.pcb_trace_id="routed-island-"+newRoutes.length
   replaceAll([...snapshot.filter(t=>!conflictSet.has(t)),candidate])
   const replacements=new Map()
   for(const original of conflicts){
    const request=pairByRoute.get(original)
    let next
    try{next=searchPair(request.pair,request.owner)}catch(e){console.log("RELOCATE_FAILED",String(e))}
    if(!next)break
    next.pcb_trace_id=original.pcb_trace_id;all.push(next);replacements.set(original,next)
   }
   if(replacements.size!==conflicts.length){replaceAll(snapshot);break}
   for(const [original,next]of replacements){
    newRoutes[newRoutes.indexOf(original)]=next;pairByRoute.set(next,pairByRoute.get(original));pairByRoute.delete(original)
   }
   newRoutes.push(candidate);pairByRoute.set(candidate,{pair,owner})
   groups.set(left,right);improvement++;handled=true
   console.log("CONNECTED_WITH_REROUTE",row.name,conflicts.length,improvement)
   break
  }
  if(!handled)replaceAll(snapshot)
 }
}
console.log("NEGOTIATED_COPPER",JSON.stringify({improvement,canRoute:possible.length,distinct:new Set(possible.map(p=>p.name)).size}))
writeFileSync("downstream/generated-processor.json.gz",gzipSync(JSON.stringify([...nativeDroplets,...newRoutes])))
writeFileSync("downstream/after.json.gz",gzipSync(JSON.stringify([...raw,...newRoutes])))
writeFileSync("downstream/disconnection-causes.json",JSON.stringify(possible))
