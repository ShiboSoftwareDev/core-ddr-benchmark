import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {Point} from "@flatten-js/core"
import {getPourPolygon} from "@tscircuit/circuit-json-util"
import {getFullConnectivityMapFromCircuitJson} from "circuit-json-to-connectivity-map"
import {getCopperPourConnectivity} from "../lib/copper-pour-connectivity/get-copper-pour-connectivity"
import {fixedCopper,VectorScene,clearanceToCopper} from "../../bus-solver/lib/vector-scene"
import {CopperIndex} from "../../bus-solver/lib/copper-index"
import {boardSegmentIsClear} from "../../bus-solver/lib/board-outline"
const read=p=>JSON.parse(gunzipSync(readFileSync("../"+p)).toString())
const base=read("fresh/current-input.json.gz"),circuit=read("fresh/augmented-circuit.json.gz").map(e=>e.type==="pcb_plated_hole"&&["hole_with_polygon_pad","pill_hole_with_rect_pad","circular_hole_with_rect_pad"].includes(e.shape)?{...e,hole_offset_x:e.hole_offset_x??0,hole_offset_y:e.hole_offset_y??0}:e)
const physicalInput=base,physicalCircuit=circuit,physicalLayout=read("circuits/icepi-sbc.json.gz")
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

const rows=read("prepared/remaining.json.gz").filter(r=>r.group==="Supply")
const srj=base,netMap=getFullConnectivityMapFromCircuitJson(circuit)
netMap.addConnections(read("fresh/extra-connectivity.json.gz"))
const id=n=>netMap.getNetConnectedToId(n)??n,geo=getCopperPourConnectivity(circuit,netMap)
const pours=circuit.filter(e=>e.type==="pcb_copper_pour").map(e=>({source:e,root:geo.physicalRoots.get(e.pcb_copper_pour_id),poly:getPourPolygon(e)}))
const stack=["top","inner1","inner2","bottom"],rules={clear:srj.minTraceToPadEdgeClearance,via:srj.minViaPadDiameter,hole:srj.minViaHoleDiameter,viaPad:srj.minViaEdgeToPadEdgeClearance,holeHole:srj.minViaHoleEdgeToViaHoleEdgeClearance}
const obstacles=srj.obstacles.map(o=>({...o,connectedTo:[...new Set([...o.connectedTo,...o.connectedTo.map(id)])]}))
const fixed=[...srj.traces],plans=[],remainingRails=[]
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const layers=p=>p.layer?[p.layer]:p.layers??[]
for(const row of rows.toSorted((a,b)=>a.conn.pointsToConnect.length-b.conn.pointsToConnect.length)){
 const net=row.conn.name,owner=id(net),width=row.conn.nominalTraceWidth??srj.minTraceWidth
 const conn={...row.conn,name:owner}
 const input={...srj,obstacles,traces:[...fixed,...plans].map(t=>({...t,connection_name:id(t.connection_name),route:t.route.map(p=>p.route_type==="via"?{...p,layers:stack}:p)}))}
 const all=fixedCopper({...input,traces:[...input.traces,...more]}),index=new CopperIndex(all),landIndex=new CopperIndex(fixedCopper({...input,traces:[]})),viaLocations=input.traces.flatMap(t=>t.route.filter(p=>p.route_type==="via"))
 const scenes=new Map(stack.map(layer=>[layer,new VectorScene(input,{...conn,pointsToConnect:[{x:0,y:0,layer}]},width,all)]))
 const regionPours=pours.filter(p=>p.source.source_net_id===net&&p.root!==undefined)
 const points=row.conn.pointsToConnect.map(p=>({...p,root:geo.physicalRoots.get(p.pcb_port_id)??p.pcb_port_id}))
 const active=new Set(points.map(p=>p.root))
 const regions=regionPours
 const parents=new Map();const get=x=>{let k=x;while(parents.has(k))k=parents.get(k);return k}
 const choices=new Map()
 function propose(a,b,cost,make){
  if(a===b)return
  const k=[String(a),String(b)].sort().join("|")
  if(!choices.has(k)||cost<choices.get(k).cost)choices.set(k,{a,b,cost,make})
 }
 const wire=(p,layer)=>({route_type:"wire",x:p.x,y:p.y,width,layer})
 const via=(p,from,to)=>({route_type:"via",x:p.x,y:p.y,from_layer:from,to_layer:to,layers:stack,via_diameter:rules.via,via_hole_diameter:rules.hole})
 const viaClear=p=>{
  const vr=rules.via/2,margin=vr+Math.max(rules.viaPad,rules.clear),box={minX:p.x-margin,maxX:p.x+margin,minY:p.y-margin,maxY:p.y+margin}
  if(!boardSegmentIsClear({input,start:p,end:p,copperRadiusMm:vr}))return false
  if(landIndex.some(box,c=>clearanceToCopper(p,p,c)<(c.owners.includes(owner)?rules.hole/2:vr+rules.viaPad)-1e-7))return false
  if(index.some(box,c=>!c.owners.includes(owner)&&clearanceToCopper(p,p,c)<vr+rules.clear-1e-7))return false
  return !viaLocations.some(v=>distance(v,p)<rules.holeHole+(rules.hole+(v.via_hole_diameter??rules.hole))/2-1e-7)
 }
 const seenVia=new Map()
 const validVia=p=>{const k=p.x.toFixed(5)+":"+p.y.toFixed(5);if(!seenVia.has(k))seenVia.set(k,viaClear(p));return seenVia.get(k)}
 for(let i=0;i<points.length;i++){
  const from=points[i]
  for(const to of points.slice(0,i)){
   if(from.root===to.root)continue
   const span=distance(from,to)
   if(span>12)continue
   for(const layer of layers(from).filter(l=>layers(to).includes(l))){
    if(scenes.get(layer).visible(from,to))propose(from.root,to.root,span,()=>[wire(from,layer),wire(to,layer)])
   }
  }
  const nearby=regions.filter(p=>p.root!==from.root&&p.poly.box.xmin<from.x+3.5&&p.poly.box.xmax>from.x-3.5&&p.poly.box.ymin<from.y+3.5&&p.poly.box.ymax>from.y-3.5)
  if(!nearby.length)continue
  const offsets=[]
  for(const o of srj.obstacles){
   if(!o.componentId||o.shape!=="circle"||!o.layers.includes(layers(from)[0]))continue
   const d=distance(o.center,from)
   if(d>0.12&&d<1.18)offsets.push({x:(o.center.x+from.x)/2,y:(o.center.y+from.y)/2})
  }
  for(let ring=1;ring<=35;ring++){
   const radius=ring/10
   const count=Math.min(64,Math.max(16,Math.round(radius*16)))
   for(let j=0;j<count;j++){const angle=2*Math.PI*j/count;offsets.push({x:from.x+radius*Math.cos(angle),y:from.y+radius*Math.sin(angle)})}
  }
  offsets.sort((a,b)=>distance(a,from)-distance(b,from))
  const found=new Set()
  for(const target of offsets){
   const d=distance(from,target),q=new Point(target.x,target.y)
   for(const pour of nearby){
    const arrival=pour.source.layer,origin=layers(from).includes(arrival)?arrival:layers(from)[0]
    const wanted=pour.root+"-"+origin+"-"+arrival
    if(found.has(wanted))continue
    const box=pour.poly.box
    if(target.x<=box.xmin||target.x>=box.xmax||target.y<=box.ymin||target.y>=box.ymax)continue
    if(!pour.poly.contains(q)||!scenes.get(origin).visible(from,target))continue
    const different=origin!==arrival
    if(different&&!validVia(target))continue
    if(!different){
      const inset=Math.min(width/3,0.06)
      if(![[inset,0],[-inset,0],[0,inset],[0,-inset]].every(([dx,dy])=>pour.poly.contains(new Point(target.x+dx,target.y+dy))))continue
    }
    propose(from.root,pour.root,d+(different?rules.via:0),()=>different?[wire(from,origin),wire(target,origin),via(target,origin,arrival),wire(target,arrival)]:[wire(from,origin),wire(target,origin)])
    found.add(wanted)
   }
   if(found.size>=nearby.length)break
  }
 }
 const used=[],newVias=[]
 for(const c of [...choices.values()].sort((a,b)=>a.cost-b.cost)){
   const a=get(c.a),b=get(c.b)
   if(a===b)continue
   const route=c.make(),v=route.find(p=>p.route_type==="via")
   if(v&&newVias.some(o=>distance(o,v)<rules.hole+rules.holeHole-1e-7))continue
   if(v)newVias.push(v)
   parents.set(a,b)
   const t={type:"pcb_trace",pcb_trace_id:"plane-island-"+plans.length,connection_name:net,route}
   plans.push(t);used.push(t)
 }
 const extra=[]
 for(const c of [...choices.values()].sort((a,b)=>a.cost-b.cost)){
  const candidate=c.make(),v=candidate.find(p=>p.route_type==="via")
  if(v&&newVias.includes(v))extra.push({...v,layers:stack,root:get(c.a)})
 }
 for(const t of used){
  const v=t.route.find(x=>x.route_type==="via")
  if(!v)continue
  const from=points.find(p=>distance(p,t.route[0])<1e-7)
  if(from)extra.push({x:v.x,y:v.y,layers:stack,root:get(from.root)})
 }
 for(const v of circuit.filter(e=>e.type==="pcb_via"&&id(e.pcb_via_id)===owner)){
  const root=geo.physicalRoots.get(v.pcb_via_id)
  if(root!==undefined && active.has(root))extra.push({x:v.x,y:v.y,layers:v.layers,root:get(root)})
 }
 if(process.env.INITIAL==="plane-ports"){
  const potential=new Map()
  const attached=new Set(points.map(p=>get(p.root)))
  const origins=points.filter(p=>attached.has(get(p.root)))
  for(const from of origins){
   const fp=new Point(from.x,from.y)
   const best=new Map()
   for(const target of regions){
    const dest=get(target.root)
    if(dest===get(from.root))continue
    const box=target.poly.box
    if(Math.hypot(Math.max(box.xmin-from.x,0,from.x-box.xmax),Math.max(box.ymin-from.y,0,from.y-box.ymax))>18)continue
    let near=fp
    if(!target.poly.contains(fp)){
      try{const d=fp.distanceTo(target.poly);near=d[1].end}catch{continue}
    }
    let anchor
    for(const radius of [0,.16,.32,.64,1.28]){
      for(let i=0;i<(radius?16:1);i++){
        const x=near.x+radius*Math.cos(i*Math.PI/8),y=near.y+radius*Math.sin(i*Math.PI/8),inset=Math.max(.15,width*.6)
        if(![[0,0],[inset,0],[-inset,0],[0,inset],[0,-inset]].every(([dx,dy])=>target.poly.contains(new Point(x+dx,y+dy))))continue
        if(!scenes.get(target.source.layer).visible({x,y},{x,y}))continue
        anchor={x,y,layer:target.source.layer,root:dest};break
      }
      if(anchor)break
    }
    if(!anchor)continue
    const k=dest+"/"+anchor.layer,dist=distance(from,anchor)
    if(dist<(best.get(k)?.d??Infinity))best.set(k,{p:anchor,d:dist})
   }
   for(const {p} of [...best.values()].sort((a,b)=>a.d-b.d).slice(0,3)){
    const k=p.x.toFixed(3)+"/"+p.y.toFixed(3)+"/"+p.layer+"/"+p.root
    potential.set(k,p)
   }
  }
  extra.push(...potential.values())
  console.log("PLANE_CONTACT_PORTS",row.name,potential.size)
 }
 remainingRails.push({conn:row.conn,name:row.name,anchors:[...points.map(p=>({...p,root:get(p.root)})),...extra]})
 const end=new Set(points.map(p=>get(p.root)))
 console.log("PHYSICAL_PLANE_LINKS",JSON.stringify({net:row.name,pads:points.length,islands:active.size,withPours:regions.length,possible:choices.size,bridges:used.length,left:end.size,copper:used.reduce((n,t)=>n+t.route.slice(1).reduce((v,p,i)=>v+distance(p,t.route[i]),0),0)}))
}
mkdirSync("../result",{recursive:true})
writeFileSync("../result/remaining-rails.json.gz",gzipSync(JSON.stringify(remainingRails)))
writeFileSync("../result/generated-processor.json.gz",gzipSync(JSON.stringify([...read("fresh/automatic-escapes.json.gz"),...plans])))
writeFileSync("../result/after.json.gz",gzipSync(JSON.stringify([...fixed,...plans])))
console.log("NATIVE_AUTO_PLANE_ROUTES",plans.length)
