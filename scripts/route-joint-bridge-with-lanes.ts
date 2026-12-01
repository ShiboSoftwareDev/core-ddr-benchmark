import {gunzipSync,gzipSync} from "node:zlib"
import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {BusLanesPipelineSolver} from "../bus-solver/lib/bus-lanes-pipeline-solver"
import {getSignalPathEndpoints,measureSignalPath} from "../bus-solver/lib/measure-signal-path"
import {busLengthReports,fixedRouteLength} from "../bus-solver/lib/route-lengths"
const input=JSON.parse(gunzipSync(readFileSync("paired/bridge.json.gz")).toString())
const owners=new Map(input.connections.flatMap(c=>c.pointsToConnect.filter(p=>p.pointId).map(p=>[p.pointId,c.name])))
if(process.env.OWNERS==="connected")for(const t of input.traces){const name=t.connectsTo?.map(p=>owners.get(p)).find(Boolean);if(name)t.connection_name=name}
input.buses=input.buses.map(b=>({...b,referenceConnectionNames:b.lengthMatchToConnectionNames,skewReference:"range"}))
const budget=input.connections.map(c=>{try{return fixedRouteLength(input,c.name)}catch(e){return String(e)}})
console.log("MATCHED_FANOUT_BUDGETS",JSON.stringify({connected:budget.filter(n=>typeof n==="number").length,lengths:budget.slice(0,9),ends:input.connections.flatMap(c=>c.pointsToConnect.map(p=>p.layer)).reduce((o,l)=>(o[l]=(o[l]??0)+1,o),{})}))
const s=new BusLanesPipelineSolver(input)
let phase
mkdirSync("calculated",{recursive:true})
try{
 while(!s.solved&&!s.failed){
  if(s.phase!==phase){phase=s.phase;console.log("INTERCONNECT_PHASE",phase,s.iterations);writeFileSync("calculated/status.json",JSON.stringify({phase,it:s.iterations}))}
  s.step()
 }
}catch(e){console.log("BRIDGE_EXCEPTION",e?.stack??String(e))}
console.log("ROUTED_INTERCONNECT",JSON.stringify({solved:s.solved,error:s.error,phase:s.phase,it:s.iterations,failure:s.failureCode,traces:s.traces.length,stats:s.stats}).slice(0,5800))
if(s.solved){console.log("BUS_TIMING",JSON.stringify(busLengthReports(input,s.traces).map(r=>[r.busId,r.matched,r.withinLengthLimit,r.aboveMinimumLength])));writeFileSync("calculated/bridge.json.gz",gzipSync(JSON.stringify(s.traces)))}
