import {readFileSync,writeFileSync,readdirSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {CopperPourPipelineSolver,convertCircuitJsonToInputProblem,initializeManifoldGeometry} from "../../pours/lib/index"
import {getFullConnectivityMapFromCircuitJson} from "circuit-json-to-connectivity-map"
const read=p=>JSON.parse(gunzipSync(readFileSync("../"+p)).toString()),save=(p,v)=>writeFileSync("../"+p,gzipSync(JSON.stringify(v)))
const fs=readdirSync("../fresh").filter(n=>/^phase-\d+-input/.test(n)).toSorted((a,b)=>+b.split("-")[1]-+a.split("-")[1])
const current=read("fresh/"+fs[0]),original=read("fresh/circuit.json.gz"),fromRouter=read("previous/generated-processor.json.gz"),layout=read("circuits/icepi-sbc.json.gz")
const map=getFullConnectivityMapFromCircuitJson(original),names=new Map(original.filter(n=>n.type==="source_net").map(n=>[n.name,n.source_net_id]))
const board=original.find(n=>n.type==="pcb_board"),raw=original.filter(e=>e.type!=="pcb_copper_pour"),extra=[]
const keyByOwner=new Map()
for(const e of raw){
 const id=e[e.type+"_id"],key=e.subcircuit_connectivity_map_key
 if(id&&key)keyByOwner.set(map.getNetConnectedToId(id)??id,key)
}
const stack=["top","inner1","inner2","bottom"]
for(const t of fromRouter){
 const id=t.connection_name,source_trace_id=t.pcb_trace_id+"-source",parent=map.getNetConnectedToId(id)??id,key=keyByOwner.get(parent)
 const metadata={subcircuit_id:board.subcircuit_id,subcircuit_connectivity_map_key:key}
 raw.push({type:"source_trace",source_trace_id,connected_source_net_ids:[id],connected_source_port_ids:[],...metadata},{...t,...metadata,source_trace_id})
 extra.push([id,t.pcb_trace_id]);let i=0
 for(const p of t.route.filter(p=>p.route_type==="via")){
  const pcb_via_id=t.pcb_trace_id+"-via-"+i++
  raw.push({type:"pcb_via",pcb_via_id,x:p.x,y:p.y,layers:stack,hole_diameter:p.via_hole_diameter,outer_diameter:p.via_diameter,pcb_trace_id:t.pcb_trace_id,...metadata})
  extra.push([id,pcb_via_id])
 }
}
const regions=layout.pours.map(p=>({pcb_board_id:board.pcb_board_id,subcircuit_id:board.subcircuit_id,layer:p.layer,source_net_id:names.get(p.selectorName),outline:p.outline,pad_margin:p.clearance,trace_margin:p.clearance,pour_margin:p.clearance,cutout_margin:p.clearance,board_edge_margin:layout.rules.min_copper_edge_clearance}))
const problem=convertCircuitJsonToInputProblem(raw,regions)
if(process.env.FILL==="minimum-width")problem.regionsForPour.forEach((r,i)=>r.minWidth=layout.pours[i].minWidth)
await initializeManifoldGeometry()
const solver=new CopperPourPipelineSolver(problem)
const {brep_shapes_by_region:shapes}=solver.getOutput()
shapes.forEach((list,i)=>list.forEach((brep_shape,j)=>raw.push({type:"pcb_copper_pour",shape:"brep",source_net_id:regions[i].source_net_id,layer:regions[i].layer,pcb_copper_pour_id:"refilled-"+i+"-"+j,subcircuit_id:board.subcircuit_id,brep_shape})))
const fixed=read("previous/after.json.gz")
current.traces=fixed
save("fresh/refilled-input.json.gz",current);save("fresh/refilled-circuit.json.gz",raw);save("fresh/extra-edges.json.gz",extra)
console.log("REFILLED_ACTUAL_BOARD",JSON.stringify({mode:process.env.FILL,native:fs[0],traces:fixed.length,new:fromRouter.length,regions:regions.length,emitted:shapes.flat().length,widths:[...new Set(layout.pours.map(p=>p.minWidth))],keys:keyByOwner.size}))
