import {readFileSync,writeFileSync,readdirSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {CopperPourPipelineSolver,convertCircuitJsonToInputProblem,initializeManifoldGeometry} from "../../pours/lib/index"
import {getFullConnectivityMapFromCircuitJson} from "circuit-json-to-connectivity-map"
const read=p=>JSON.parse(gunzipSync(readFileSync("../"+p)).toString()),save=(p,v)=>writeFileSync("../"+p,gzipSync(JSON.stringify(v)))
const fs=readdirSync("../fresh").filter(n=>/^phase-\d+-input/.test(n)).toSorted((a,b)=>+b.split("-")[1]-+a.split("-")[1])
const current=read("fresh/"+fs[0]),original=read("fresh/circuit.json.gz"),fromRouter=read("previous/after.json.gz"),layout=read("circuits/icepi-sbc.json.gz")
const map=getFullConnectivityMapFromCircuitJson(original),names=new Map(original.filter(n=>n.type==="source_net").map(n=>[n.name,n.source_net_id]))
const board=original.find(n=>n.type==="pcb_board"),raw=original.filter(e=>!["pcb_copper_pour","pcb_trace","pcb_via"].includes(e.type)),extra=[]
const keyByOwner=new Map()
for(const e of raw){
 const id=e[e.type+"_id"],key=e.subcircuit_connectivity_map_key
 if(id&&key)keyByOwner.set(map.getNetConnectedToId(id)??id,key)
}
const stack=["top","inner1","inner2","bottom"]
const netForRoot=new Map(original.filter(e=>e.type==="source_net").map(n=>[map.getNetConnectedToId(n.source_net_id)??n.source_net_id,n.source_net_id]))
const seen=new Set()
let unknown=0
for(const t of fromRouter){
 if(seen.has(t.pcb_trace_id))throw Error("Duplicate trace id "+t.pcb_trace_id)
 seen.add(t.pcb_trace_id)
 const id=t.connection_name,source_trace_id="stitched-input-"+t.pcb_trace_id,parent=map.getNetConnectedToId(id)??id,key=keyByOwner.get(parent)
 const owner=netForRoot.get(parent)
 if(!owner){ 
   const connected=original.find(e=>e.type==="source_trace"&&e.source_trace_id===id)
   if(unknown++<12)console.log("ROUTE_OWNER_BEFORE_STITCHING",id,key,connected?.connected_source_net_ids)
 }
 const source=original.find(e=>e.type==="source_trace"&&e.source_trace_id===id)
 const domains=owner?[owner]:source?.connected_source_net_ids??[]
 const ports=source?.connected_source_port_ids??[]
 const metadata={subcircuit_id:board.subcircuit_id,subcircuit_connectivity_map_key:key}
 raw.push({type:"source_trace",source_trace_id,connected_source_net_ids:domains,connected_source_port_ids:ports,...metadata},{...t,route:t.route.map(p=>p.route_type==="via"?{...p,outer_diameter:p.via_diameter,hole_diameter:p.via_hole_diameter}:p),...metadata,source_trace_id})
 extra.push([id,t.pcb_trace_id]);let i=0
 for(const p of t.route.filter(p=>p.route_type==="via")){
  const pcb_via_id=t.pcb_trace_id+"-via-"+i++
  raw.push({type:"pcb_via",pcb_via_id,x:p.x,y:p.y,layers:stack,hole_diameter:p.via_hole_diameter,outer_diameter:p.via_diameter,pcb_trace_id:t.pcb_trace_id,...metadata})
  extra.push([id,pcb_via_id])
 }
}
const regions=layout.pours.map(p=>({pcb_board_id:board.pcb_board_id,subcircuit_id:board.subcircuit_id,layer:p.layer,source_net_id:names.get(p.selectorName),outline:p.outline,pad_margin:p.clearance,trace_margin:p.clearance,pour_margin:p.clearance,cutout_margin:p.clearance,board_edge_margin:layout.rules.min_copper_edge_clearance}))
const problem=convertCircuitJsonToInputProblem(raw,regions)
if(true)problem.regionsForPour.forEach((r,i)=>r.minWidth=layout.pours[i].minWidth)
await initializeManifoldGeometry()
const solver=new CopperPourPipelineSolver(problem)
const {brep_shapes_by_region:shapes}=solver.getOutput()
shapes.forEach((list,i)=>list.forEach((brep_shape,j)=>raw.push({type:"pcb_copper_pour",shape:"brep",source_net_id:regions[i].source_net_id,layer:regions[i].layer,pcb_copper_pour_id:"refilled-"+i+"-"+j,subcircuit_id:board.subcircuit_id,brep_shape})))
save("fresh/stitch-input.json.gz",raw)
console.log("TSX_POUR_REFILL",JSON.stringify({traces:fromRouter.length,sourceNets:names.size,unknown,regions:regions.length,pours:shapes.flat().length,pourLayers:regions.map(p=>[p.layer,p.source_net_id])}))
