import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import {getRoutedLengthWindows} from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
const read=path=>JSON.parse(gunzipSync(readFileSync(path)).toString())
const [p]=read("captured/length-matcher-input.json.gz")
const before=p.routedTraces
const separate=read("ddr/matched-traces.json.gz")
const map=new Map(separate.map(t=>[t.pcb_trace_id,t]))
function endpointsMatch(a,b){
 const d=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
 return d(a.route[0],b.route[0])<1e-6&&d(a.route.at(-1),b.route.at(-1))<1e-6 && a.route[0].layer===b.route[0].layer && a.route.at(-1).layer===b.route.at(-1).layer
}
const sourceIds=new Map(JSON.parse(readFileSync("captured/source-nets.json","utf8")))
const foreign=before.filter(t=>!map.has(t.pcb_trace_id)||!endpointsMatch(t,map.get(t.pcb_trace_id)))
console.log("TERMINAL_IDENTITY",before.length,foreign.map(t=>t.pcb_trace_id))
if(process.env.VARIANT!=="after-storage")p.routedTraces=before.map(t=>{const s=map.get(t.pcb_trace_id);return s&&endpointsMatch(t,s)?{...t,route:s.route}:t})
const input=p.input
const windows=getRoutedLengthWindows(input,p.routedTraces)
const all=p.routedTraces
const fixed=[...input.traces??[],...all.filter(t=>!windows.some(w=>w.trace===t))]
const copper=new RoutedBusCopper(input,fixed)
const rows=windows.map(w=>{
 const t=w.trace
 return {owner:w.connection.name,name:sourceIds.get(w.connection.name),id:t.pcb_trace_id,timing:copper.meetsWindow(w,t),board:copper.clearsBoard(t),self:copper.isSelfShort(t),fixed:copper.conflicts(t,input.traces??[]).map(t=>t.pcb_trace_id),peers:copper.conflicts(t,all.filter(o=>o!==t)).map(t=>t.pcb_trace_id)}
})
const clear=rows.filter(r=>r.timing&&r.board&&!r.self&&!r.fixed.length&&!r.peers.length)
console.log("STORAGE_GEOMETRY",JSON.stringify({variant:process.env.VARIANT,clean:clear.length,signals:rows.length,conflictingStorage:rows.filter(r=>r.fixed.length).map(r=>[r.name,r.fixed.length]),outsideWindow:rows.filter(r=>!r.timing).length,boardViolations:rows.filter(r=>!r.board).length,shorts:rows.filter(r=>r.self).length}))
mkdirSync("starting",{recursive:true});writeFileSync("starting/score.json",JSON.stringify(rows,null,2))
writeFileSync("starting/problem.json.gz",gzipSync(JSON.stringify([p])))
