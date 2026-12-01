import {readFileSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {getFullConnectivityMapFromCircuitJson} from "../checks/node_modules/circuit-json-to-connectivity-map"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const source=read("fresh/circuit.json.gz"),map=getFullConnectivityMapFromCircuitJson(source)
const key=id=>map.getNetConnectedToId(id)??id
const names=new Map(source.filter(e=>e.type==="source_net").map(e=>[key(e.source_net_id),e.source_net_id]))
const norm=t=>({...t,connection_name:names.get(key(t.connection_name))??t.connection_name,route:t.route.map(p=>p.route_type==="via"?{...p,layers:["top","inner1","inner2","bottom"]}:p)})
const model=read("model/input.json.gz"),timings=new Set(model.buses.flatMap(b=>[...b.connectionNames,...b.referenceConnectionNames??[]]).map(n=>names.get(key(n))??n))
const stage=read("fresh/phase-5-input.json.gz"),recent=read("model/output.json.gz").traces.map(norm),previous=read("previous/after.json.gz").map(norm)
const fixed=recent.filter(t=>!t.pcb_trace_id.startsWith("future-pad-")),extras=recent.filter(t=>!fixed.includes(t)),ids=new Set(fixed.map(t=>t.pcb_trace_id)),copper=new RoutedBusCopper(stage,fixed)
const geometry=(t,items)=>!copper.hasConflict(t,items)
if(fixed.some(t=>!geometry(t,fixed.filter(k=>t!==k))))throw Error("Early timed routing has a copper conflict")
for(const t of extras)if(geometry(t,fixed)){fixed.push(t);ids.add(t.pcb_trace_id)}
const keep=[],rejected=[]
for(const t of previous){
 if(timings.has(t.connection_name)||ids.has(t.pcb_trace_id))continue
 if(!geometry(t,fixed)){rejected.push(t);continue}
 keep.push(t)
}
const assembled=[...fixed,...keep]
if(new Set(assembled.map(t=>t.pcb_trace_id)).size!==assembled.length)throw Error("Duplicate generated track")
console.log("COMBINED_VALID_TIMING_AND_ORDINARY",JSON.stringify({timedAndPower:fixed.length,savedOrdinary:keep.length,displaced:rejected.map(t=>[t.connection_name,t.pcb_trace_id])}))
writeFileSync("previous/after.json.gz",gzipSync(JSON.stringify(assembled)))
