import {readFileSync,writeFileSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {RoutedBusLengthSolver} from "../bus-solver/lib/routed-bus-lengths/routed-bus-length-solver"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import {busLengthReports} from "../bus-solver/lib/route-lengths"
const problem=JSON.parse(gunzipSync(readFileSync("guard/input.json.gz")).toString())
const solver=new RoutedBusLengthSolver(problem)
while(!solver.solved&&!solver.failed){solver.step();if(solver.iterations%30===0)console.log("DDR_REPLAN_PROGRESS",solver.iterations)}
const traces=solver.solved?solver.getOutput().traces:solver.routes
const report=busLengthReports(problem.input,traces)
const all=[...problem.input.traces,...traces],copper=new RoutedBusCopper(problem.input,problem.input.traces)
const hits=traces.flatMap(t=>copper.conflicts(t,all.filter(o=>o!==t)).map(o=>[t.pcb_trace_id,o.pcb_trace_id]))
console.log("CONSTRAINED_MEMORY_REPLANNED",JSON.stringify({solved:solver.solved,error:solver.error,passing:report.filter(r=>r.aboveMinimumLength&&r.withinLengthLimit&&(r.toleranceMm===null||r.matched)).length,contacts:hits.slice(0,6)}))
writeFileSync("guard/output.json.gz",gzipSync(JSON.stringify({traces:all})))
writeFileSync("fresh/phase-1-input.json.gz",gzipSync(JSON.stringify(problem.input)))
writeFileSync("fresh/phase-1-output.json.gz",gzipSync(JSON.stringify({traces:all})))
