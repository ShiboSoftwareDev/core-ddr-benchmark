import {readFileSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString()),save=(p,v)=>writeFileSync(p,gzipSync(JSON.stringify(v)))
const fresh=read("fresh/phase-5-input.json.gz"),native=read("native-storage/phase-6-input.json.gz"),old=read("native-storage/phase-5-input.json.gz")
const ordinary=new Set(old.connections.map(c=>c.name))
const base=native.traces.filter(t=>!ordinary.has(t.connection_name))
const ids=new Map(fresh.traces.map(t=>[t.pcb_trace_id,t])),changed=base.filter(t=>!ids.has(t.pcb_trace_id)||JSON.stringify(ids.get(t.pcb_trace_id).route)!==JSON.stringify(t.route))
console.log("NATIVE_STORAGE_COPPER_EDITS",JSON.stringify({input:fresh.traces.length,next:native.traces.length,remaining:base.length,changed:changed.map(t=>[t.pcb_trace_id,t.connection_name])}).slice(0,3100))
if(base.length!==fresh.traces.length)throw Error("A storage replacement lost a pre-existing component route")
if(process.env.INITIAL==="all-storage")fresh.traces=native.traces
if(process.env.INITIAL==="updated-landings")fresh.traces=base
save("fresh/phase-5-input.json.gz",fresh)
