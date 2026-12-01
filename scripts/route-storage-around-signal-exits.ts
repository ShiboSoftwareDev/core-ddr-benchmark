import {readFileSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "@tscircuit/capacity-autorouter"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString()),save=(p,v)=>writeFileSync(p,gzipSync(JSON.stringify(v)))
const base=read("fresh/phase-5-input.json.gz"),ends=read("fresh/automatic-escapes.json.gz").map(t=>({...t,isFixed:true})),s=new Pipeline({...base,traces:[...base.traces,...ends]})
s.solve()
console.log("STORAGE_AFTER_RESERVED_SURFACE_PADS",JSON.stringify({escapes:ends.length,solved:s.solved,phase:s.getCurrentPhase(),error:s.error}))
if(s.solved){base.traces=s.getOutputSimpleRouteJson().traces;save("fresh/phase-5-input.json.gz",base);save("fresh/automatic-escapes.json.gz",[])}
