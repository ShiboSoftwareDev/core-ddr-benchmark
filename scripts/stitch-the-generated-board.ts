import {readFileSync,writeFileSync} from "node:fs"
import {gunzipSync} from "node:zlib"
import {ViaStitchSolver} from "../stitch/lib/solvers/ViaStitchSolver"
import {pointSegmentDistanceToPoints} from "../bus-solver/lib/geometry"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const input=read("fresh/stitch-input.json.gz"),board=input.find(e=>e.type==="pcb_board"),layout=read("circuits/icepi-sbc.json.gz")
const pours=input.filter(e=>e.type==="pcb_copper_pour")
const solver=new ViaStitchSolver({circuitJson:input,options:{sourceNetIds:[...new Set(pours.map(p=>p.source_net_id))],viaHoleDiameter:board.min_via_hole_diameter,viaOuterDiameter:board.min_via_pad_diameter}})
solver.solve()
if(!solver.solved)throw Error(solver.error)
const sourceTraces=new Map(input.filter(e=>e.type==="source_trace").map(t=>[t.source_trace_id,t]))
const wires=input.filter(t=>t.type==="pcb_trace").flatMap(t=>t.route.flatMap((b,i)=>{
 const a=t.route[i-1];if(!a||a.x===b.x&&a.y===b.y)return []
 return [{a,b,layer:a.layer??a.to_layer,width:a.width??b.width,net:sourceTraces.get(t.source_trace_id)?.connected_source_net_ids?.[0]}]
}))
const inner=wires.filter(s=>s.layer!=="bottom"&&s.layer!=="top")
const hits=new Map(),{pcbVias,processedCopperPourPairCount}=solver.getOutput()
const checked=pcbVias.filter(v=>{
 const conflict=wires.find(s=>s.net!==v.source_net_id&&pointSegmentDistanceToPoints(v,s.a,s.b)<layout.rules.min_clearance+(v.outer_diameter+s.width)/2-1e-8)
 if(conflict)hits.set(conflict.layer,(hits.get(conflict.layer)??0)+1)
 return !conflict
})
console.log("VIA_STITCH_REAL_POURS",JSON.stringify({processedCopperPourPairCount,generated:pcbVias.length,throughCopperClear:checked.length,foreignTraceConflicts:Object.fromEntries(hits),innerWires:inner.length}))
writeFileSync("fresh/generated-stitches.json",JSON.stringify(process.env.STITCH==="native"?pcbVias:checked))
