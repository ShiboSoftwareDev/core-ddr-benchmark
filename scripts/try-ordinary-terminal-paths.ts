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
const files=readdirSync("fresh").filter(p=>p.match(/^phase-\d+-input/)).toSorted((a,b)=>+b.split("-")[1]-+a.split("-")[1])
const srj=read("fresh/"+(process.env.SAMPLE==="remaining"?"phase-3-input.json.gz":files[0]))
const circuit=read("fresh/circuit.json.gz")
const labels=new Map(circuit.filter(x=>x.type==="source_net").map(n=>[n.source_net_id,n.name]))
if(process.env.SAMPLE==="remaining"){
 const solved=new Set(JSON.parse(readFileSync("checkpoint/report.json","utf8")).filter(t=>t.solved).flatMap(t=>t.names))
 srj.connections=srj.connections.filter(c=>!solved.has(labels.get(c.name)??c.name))
 srj.traces=read("checkpoint/accepted.json.gz")
}
const stack=getCopperLayerNames(srj.layerCount)
const initial=(srj.traces??[]).map(t=>({...t,route:t.route.map(p=>p.route_type==="via"?{...p,layers:stack}:p)}))
const p=new Pipeline(srj)
while(!p.failed&&!p.solved&&!p.netToPointPairsSolver?.solved)p.step()
if(!p.netToPointPairsSolver?.solved)throw Error("Native pad pairs were not generated")
let pairs=p.netToPointPairsSolver.newConnections
const netNames=new Set(srj.connections.map(c=>c.name)),all=[...initial],errors=[],newTraces=[]
console.log("NATIVE_PAD_PAIRS",srj.connections.length,pairs.length,initial.length)
mkdirSync("calculated",{recursive:true})

const withBaseline=process.env.SAMPLE!=="storage"
const prior=withBaseline?read("direct/traces.json.gz"):[], missed=withBaseline?JSON.parse(readFileSync("direct/errors.json","utf8")):[]
const missing=new Set(missed.map(m=>m.pair))
if(process.env.ORDER==="repair" && withBaseline) {
 all.push(...prior)
 pairs=pairs.filter(c=>missing.has(c.name))
} else {
 pairs=pairs.toSorted((a,b)=>Number(missing.has(b.name))-Number(missing.has(a.name)) || (process.env.ORDER==='hardest-first' ? Math.hypot(b.pointsToConnect[0].x-b.pointsToConnect[1].x,b.pointsToConnect[0].y-b.pointsToConnect[1].y)-Math.hypot(a.pointsToConnect[0].x-a.pointsToConnect[1].x,a.pointsToConnect[0].y-a.pointsToConnect[1].y) : 0))
}
const summaries=[]
for(const pair of pairs){
 const owner=netNames.has(pair.name)?pair.name:pair.__rootConnectionNames?.find(n=>netNames.has(n))
 if(!owner)throw Error("Missing electrical parent "+pair.name)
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
 const seed={type:"pcb_trace",pcb_trace_id:"astar-"+pair.name,connection_name:owner,route:terminals.map(p=>wire(p,p.layer))}
 const window={connection,trace:seed,from:terminals[0],to:terminals[1],initialMm:span,targetMm:span,minMm:0,maxMm:Infinity,allowedLayers:srj.allowedLayers??stack}
 const attempts=[]
 let chosen
 for(const [padding,pitch] of [[3,1],[6,0.68],[12,0.5],[28,0.85]]){
   const step=copper.pitch(pitch)
   const grid=new LengthSearchGrid({input:state,window:{...window,targetMm:span+padding},trace:seed,obstacles:all,step})
   const ends=(terminal)=>{
    const nodes=new Map()
    const cx=Math.round((terminal.x-grid.origin.x)/step),cy=Math.round((terminal.y-grid.origin.y)/step)
    for(const name of endLayers(terminal)){
     const z=grid.layers.indexOf(name)
     if(z<0)continue
     for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
      const x=cx+dx,y=cy+dy
      if(x<0||x>=grid.columns||y<0||y>=grid.rows)continue
      const id=z*grid.area+y*grid.columns+x
      if(grid.blocked[id])continue
      const q=grid.point(id)
      if(grid.scenes[z].visible(terminal,q))nodes.set(id,Math.hypot(q.x-terminal.x,q.y-terminal.y))
     }
    }
    return nodes
   }
   const start=ends(from),end=ends(to)
   const h=id=>{const q=grid.point(id),dx=Math.abs(q.x-to.x),dy=Math.abs(q.y-to.y);return Math.max(dx,dy)+(Math.SQRT2-1)*Math.min(dx,dy)}
   const costs=new Float64Array(grid.size).fill(Infinity),prev=new Int32Array(grid.size).fill(-2)
   const queue=new GridHeap(grid.size)
   for(const [id,d] of start){costs[id]=d;prev[id]=-1;queue.push(id,d,d+h(id))}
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
     const next=cost+step*(dir<4?1:Math.SQRT2)
     if(grid.blocked[neighbour]||next>=costs[neighbour]-1e-9||!grid.edgeIsClear(id,dir))continue
     costs[neighbour]=next;prev[neighbour]=id;queue.push(neighbour,next,next+h(neighbour))
    }
    if(grid.viaBlocked[cell])continue
    for(let other=0;other<grid.layers.length;other++){
     const neighbour=other*grid.area+cell,next=cost+grid.viaCost
     if(grid.blocked[neighbour]||next>=costs[neighbour]-1e-9)continue
     costs[neighbour]=next;prev[neighbour]=id;queue.push(neighbour,next,next+h(neighbour))
    }
   }
   const a={pitch,padding,expanded,starts:start.size,ends:end.size,found:found>=0}
   if(found>=0) {
    const ids=[];for(let id=found;id>=0;id=prev[id])ids.push(id)
    ids.reverse()
    let layer=grid.layers[Math.floor(ids[0]/grid.area)],points=[from]
    const route=[]
    for(const id of ids){
     const next=grid.layers[Math.floor(id/grid.area)],q=grid.point(id)
     if(next!==layer){route.push(...simplify(points).map(t=>wire(t,layer)),grid.via(q,{from:layer,to:next}));points=[];layer=next}
     points.push(q)
    }
    points.push(to);route.push(...simplify(points).map(t=>wire(t,layer)))
    const candidate={...seed,route}
    const actualWindow={...window,from:{...from,layer:route[0].layer},to:{...to,layer:route.at(-1).layer}}
    a.conflicts=copper.conflicts(candidate,all).map(t=>t.pcb_trace_id)
    a.board=copper.clearsBoard(candidate);a.self=copper.isSelfShort(candidate);a.path=copper.meetsWindow(actualWindow,candidate)
    if(!a.conflicts.length&&a.board&&!a.self&&a.path)chosen=candidate
   }
   attempts.push(a)
   if(chosen)break
   if(!start.size||!end.size){
    if(attempts.length===1){
     const nearby=(t)=>fixedCopper({...state,traces:all}).filter(o=>endLayers(t).includes(o.layer)&&clearanceToCopper(t,t,o)<width/2+copper.clearance).map(o=>({layer:o.layer,owners:o.owners.slice(0,8)})).slice(0,9)
     console.log("PAD_COPPER",pair.name,JSON.stringify({from,to,a:nearby(from),b:nearby(to)}))
    }
   }
 }
 if(chosen){newTraces.push(chosen);all.push(chosen)}else errors.push({pair:pair.name,owner,from,to})
 const result={pair:pair.name,name:labels.get(owner),solved:!!chosen,attempts}
 summaries.push(result);console.log("ACTUAL_PAD_ASTAR",JSON.stringify(result))
 writeFileSync("calculated/traces.json.gz",gzipSync(JSON.stringify(newTraces)))
 writeFileSync("calculated/errors.json",JSON.stringify(errors))
 writeFileSync("calculated/search.json",JSON.stringify(summaries))
}
console.log("FINISHED_ASTAR",JSON.stringify({pairs:pairs.length,solved:newTraces.length,open:errors.length}))
