import { readFileSync, writeFileSync } from "node:fs"
import { gunzipSync, gzipSync } from "node:zlib"
import { RoutedBusLengthSolver } from "../bus-solver/lib/routed-bus-lengths/routed-bus-length-solver"
import { RoutedBusCopper } from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import { getRoutedLengthWindows } from "../bus-solver/lib/routed-bus-lengths/get-routed-length-windows"
import { measureSignalPath } from "../bus-solver/lib/measure-signal-path"
import { busLengthReports } from "../bus-solver/lib/route-lengths"
import type { Trace } from "../bus-solver/lib/types"

function readCapture(filename: string) {
  return JSON.parse(gunzipSync(readFileSync(`captured/${filename}.json.gz`)).toString())
}

const [problem]: ConstructorParameters<typeof RoutedBusLengthSolver> = readCapture("length-matcher-input")
const circuitJson = readCapture("circuit") as { type: string; name?: string; source_net_id?: string }[]
const names = new Map(circuitJson.filter((part) => part.type === "source_net").map((net) => [net.source_net_id, net.name]))
const { input } = problem
const variant = process.argv[2] ?? "control"
const originalWindowCheck = RoutedBusCopper.prototype.meetsWindow
if (variant === "earlier-physical-checks") {
  RoutedBusCopper.prototype.meetsWindow = function(window, trace) {
    return originalWindowCheck.call(this, window, trace) && this.clearsBoard(trace) && !this.isSelfShort(trace)
  }
} else if (variant === "nominal-before-search") {
  const copper = new RoutedBusCopper(input, [])
  const mutableIds = new Set(getRoutedLengthWindows(input, problem.routedTraces)
    .filter((window) => !problem.fixedConnectionNames?.includes(window.connection.name))
    .map((window) => window.trace.pcb_trace_id))
  problem.routedTraces = problem.routedTraces.map((trace) =>
    mutableIds.has(trace.pcb_trace_id) ? copper.prepareNominal(trace) : trace)
} else if (variant !== "control") {
  throw new Error("Unknown benchmark variant " + variant)
}

const solver = new RoutedBusLengthSolver(problem)
try {
  solver.solve()
} catch (error) {
  console.log("SOLVER_EXCEPTION", String(error))
}
const traces: Trace[] = Reflect.get(solver, "routes")
const windows = getRoutedLengthWindows(input, problem.routedTraces)
const mutableIds = new Set(windows.filter((window) =>
  !problem.fixedConnectionNames?.includes(window.connection.name)).map((window) => window.trace.pcb_trace_id))
const fixed = [...(input.traces ?? []), ...traces.filter((trace) => !mutableIds.has(trace.pcb_trace_id))]
const copper = new RoutedBusCopper(input, fixed)
const rows = windows.map((window) => {
  const trace = traces.find((trace) => trace.pcb_trace_id === window.trace.pcb_trace_id)!
  const others = [...(input.traces ?? []), ...traces.filter((other) => other !== trace)]
  const measuredMm = measureSignalPath({ input, traces: [trace, ...fixed.filter((other) => other.connection_name === trace.connection_name && other !== trace)], connectionName: window.connection.name, from: window.from, to: window.to })
  return {
    net: names.get(window.connection.name), connection: window.connection.name,
    initialMm: window.initialMm, minMm: window.minMm, maxMm: window.maxMm, measuredMm,
    inWindow: originalWindowCheck.call(copper, window, trace),
    clearsBoard: copper.clearsBoard(trace), selfShort: copper.isSelfShort(trace),
    blockers: copper.conflicts(trace, others).map((other) => other.pcb_trace_id),
  }
})
const failed = rows.filter((r) => !r.inWindow || !r.clearsBoard || r.selfShort || r.blockers.length)
const reports = busLengthReports(input, traces)
const summary = {
  variant, matchingSolved: solver.solved, matchingError: solver.error, checkedSignals: rows.length,
  allChecksPassed: rows.length - failed.length, failing: failed,
  passingBuses: reports.filter((r) => r.aboveMinimumLength && r.withinLengthLimit && (r.toleranceMm === null || r.matched)).length,
  checkedBuses: reports.length,
}
console.log("ROUTED_LENGTH_AUDIT", JSON.stringify(summary))
writeFileSync("length-audit.json", JSON.stringify({ summary, rows, reports }, null, 2))
writeFileSync("matched-traces.json.gz", gzipSync(JSON.stringify(traces)))
