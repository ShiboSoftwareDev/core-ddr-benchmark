import {readFileSync,writeFileSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {getFullConnectivityMapFromCircuitJson} from "circuit-json-to-connectivity-map"
import {getCopperPourConnectivity} from "../lib/copper-pour-connectivity/get-copper-pour-connectivity"
import {getShapeUnionBounds,isViaAnnulusInsideShapeUnion} from "../../stitch/lib/geometry/brep-point-containment"
const read=p=>JSON.parse(gunzipSync(readFileSync("../"+p)).toString())
const circuit=read("fresh/stitch-input.json.gz"),layout=read("circuits/icepi-sbc.json.gz"),stage=read("fresh/phase-5-input.json.gz"),all=read("previous/after.json.gz")
const map=getFullConnectivityMapFromCircuitJson(circuit)
for(const t of circuit.filter(e=>e.type==="pcb_trace"))map.addConnections([[t.connection_name,t.pcb_trace_id]])
for(const v of circuit.filter(e=>e.type==="pcb_via"&&e.pcb_trace_id))map.addConnections([[v.pcb_trace_id,v.pcb_via_id]])
const net=id=>map.getNetConnectedToId(id)??id
const settings=new Map(layout.nets.map(n=>[n.selectorName,n])),byRoot=new Map(circuit.filter(e=>e.type==="source_net").map(n=>[net(n.source_net_id),n]))
const normalized=circuit.map(e=>e.type==="pcb_plated_hole"&&["hole_with_polygon_pad","pill_hole_with_rect_pad","circular_hole_with_rect_pad"].includes(e.shape)?{...e,hole_offset_x:e.hole_offset_x??0,hole_offset_y:e.hole_offset_y??0}:e)
const phys=getCopperPourConnectivity(normalized,map),roots=phys.physicalRoots
const rows=new Map(),floating=new Set(phys.getIsolatedPours().map(p=>p.pcb_copper_pour_id))
const sourceFor=id=>byRoot.get(net(id))
for(const port of circuit.filter(e=>e.type==="pcb_port")){
 const owner=sourceFor(port.pcb_port_id),root=roots.get(port.pcb_port_id)
 if(!owner||root===undefined)continue
 const info=settings.get(owner.name)
 if(!info||info.pins.length<2||info.name.startsWith("/DDR3/"))continue
 const row=rows.get(owner.source_net_id)??{name:info.name,owner:owner.source_net_id,width:info.width,pads:[],anchors:[],pours:[]}
 rows.set(owner.source_net_id,row)
 const layers=port.layers?.length?port.layers:[port.layer??"top"]
 row.pads.push({...port,root,...(layers.length===1?{layer:layers[0]}:{layers})})
}
for(const row of rows.values())row.anchors.push(...row.pads)
for(const e of circuit){
 if(e.type!=="pcb_trace"&&e.type!=="pcb_via"&&e.type!=="pcb_copper_pour")continue
 const id=e[e.type+"_id"],owner=sourceFor(e.source_net_id??id),row=owner&&rows.get(owner.source_net_id)
 if(!row)continue
 if(e.type==="pcb_copper_pour"){
  const root=roots.get(id),shape=e.brep_shape
  if(root!==undefined&&shape&&!floating.has(id))row.pours.push({root,id,layer:e.layer,shape,bounds:getShapeUnionBounds([shape])})
 }else if(e.type==="pcb_via"){
  const root=roots.get(id)
  if(root!==undefined)row.anchors.push({x:e.x,y:e.y,layers:e.layers,root})
 }else for(const [i,b] of e.route.entries()){
   const a=e.route[i-1];if(!a)continue
   const root=roots.get(id+"-segment-"+(i-1)),layer=a.layer??a.to_layer
   if(root===undefined||!layer)continue
   const d=Math.hypot(b.x-a.x,b.y-a.y),n=Math.ceil(d/1.2)
   if(n===0)continue
   for(let j=0;j<=n;j++)row.anchors.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n,layer,root})
 }
}
for(const row of rows.values()){
 // A terminal or another region across a layer can land on a filled polygon.
 // Only include samples covered by the same-net BRep, including its holes.
 const anchors=[...row.anchors]
 for(const pour of row.pours){
  const b=pour.bounds;if(!b)continue
  for(const a of anchors.filter(p=>p.root!==pour.root)){
   const x=Math.max(b.minX,Math.min(b.maxX,a.x)),y=Math.max(b.minY,Math.min(b.maxY,a.y))
   for(const [dx,dy] of [[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3],[.6,0],[-.6,0],[0,.6],[0,-.6]]){
    const point={x:x+dx,y:y+dy}
    if(!isViaAnnulusInsideShapeUnion({center:point,radius:Math.max(stage.minTraceWidth,(row.width??0))/2,shapes:[pour.shape]}))continue
    row.anchors.push({...point,layer:pour.layer,root:pour.root});break
   }
  }
  // Sample sparse parts of a pour whose nearest boundary is concave.
  if(b.maxX-b.minX<25&&b.maxY-b.minY<25)for(let y=b.minY+.12;y<b.maxY;y+=.65)for(let x=b.minX+.12;x<b.maxX;x+=.65){
    if(isViaAnnulusInsideShapeUnion({center:{x,y},radius:Math.max(stage.minTraceWidth,(row.width??0))/2,shapes:[pour.shape]}))row.anchors.push({x,y,layer:pour.layer,root:pour.root})
  }
 }
 row.anchors=[...new Map(row.anchors.map(p=>[[p.root,p.x.toFixed(3),p.y.toFixed(3),p.layer??p.layers.join("/")].join(":"),p])).values()]
 row.pours=row.pours.map(({root,layer,id})=>({root,layer,id}))
}
const unfinished=[...rows.values()].filter(row=>new Set([...row.pads,...row.pours].map(p=>p.root)).size>1)
const ownerById=Object.fromEntries(all.map(t=>[t.connection_name,sourceFor(t.connection_name)?.source_net_id??t.connection_name]))
const board={...stage,buses:[],connections:[],traces:all.map(t=>({...t,connection_name:ownerById[t.connection_name]})),obstacles:stage.obstacles.map(o=>({...o,connectedTo:[...new Set([...o.connectedTo,...o.connectedTo.map(id=>sourceFor(id)?.source_net_id).filter(Boolean)])]}))}
console.log("AFTER_ROUTING_PHYSICAL_COMPONENTS",JSON.stringify({nets:rows.size,unfinished:unfinished.map(r=>[r.name,new Set(r.pads.map(p=>p.root)).size,new Set([...r.pads,...r.pours].map(p=>p.root)).size,r.anchors.length]),unconnectedPourCount:floating.size}))
writeFileSync("../fresh/copper-components.json.gz",gzipSync(JSON.stringify({unfinished,board})))
