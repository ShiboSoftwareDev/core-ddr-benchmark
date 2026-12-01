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

import { icePiDdrSource } from "../circuits/icepi-sbc-source"

function readTraces(directory: string): Trace[] {
  return JSON.parse(gunzipSync(readFileSync(`${directory}/matched-traces.json.gz`)).toString())
}
const [problem]: ConstructorParameters<typeof RoutedBusLengthSolver> = readCapture("length-matcher-input")
const { input } = problem
const previous = readTraces("physical")
const control = readTraces("control")
const audit = JSON.parse(readFileSync("physical/length-audit.json", "utf8"))
const pendingNames = new Set<string>(audit.summary.failing.map((row: { connection: string }) => row.connection))
const window = getRoutedLengthWindows(input, problem.routedTraces).find(
  (w) => w.connection.name === [...pendingNames][Number(process.argv[2])],
)
if (!window) throw new Error("Missing pending carrier")
const circuitJson = readCapture("circuit") as { type: string; source_net_id?: string; name?: string }[]
const selectorName = circuitJson.find((e) => e.type === "source_net" && e.source_net_id === window.connection.name)?.name
const nativeNet = icePiDdrSource.traces.find((t) => t.name === selectorName)?.nativeNet
const windows = getRoutedLengthWindows(input, problem.routedTraces)
const mutable = new Set(windows.filter((w) => !problem.fixedConnectionNames?.includes(w.connection.name)).map((w) => w.trace.pcb_trace_id))
const fixed = [...(input.traces ?? []), ...previous.filter((t) => !mutable.has(t.pcb_trace_id))]
const complete = previous.filter((t) => mutable.has(t.pcb_trace_id) && !pendingNames.has(t.connection_name!))
const copper = new RoutedBusCopper(input, fixed)
const held = [...fixed, ...complete]
const originalWindowCheck = RoutedBusCopper.prototype.meetsWindow
RoutedBusCopper.prototype.meetsWindow = function(w,t) {
  return originalWindowCheck.call(this,w,t) && this.clearsBoard(t) && !this.isSelfShort(t)
}
const candidates: { trace: Trace; from: string; blockers: string[] }[] = []
function consider(trace: Trace | undefined, from: string) {
  if (!trace || !copper.meetsWindow(window!,trace) || copper.hasConflict(trace,fixed)) return
  const blockers = copper.conflicts(trace, complete).map((t) => t.pcb_trace_id)
  if (candidates.some((other) => JSON.stringify(other.trace.route) === JSON.stringify(trace.route))) return
  candidates.push({ from, blockers, trace })
  console.log("CANDIDATE", JSON.stringify({ net: nativeNet, from, blockers }))
}
const seeds = [control,previous,problem.routedTraces].map((traces) => traces.find((trace) => trace.pcb_trace_id === window.trace.pcb_trace_id)!)
for (const [i,seed] of seeds.entries()) consider(seed, "saved-" + i)
for (const [name, obstacles] of [["held", held], ["fixed", fixed]] as const) {
  for (const [i,seed] of seeds.entries()) {
    for (const refine of [false,true]) {
      consider(copper.plan(window, {trace:seed, obstacles, refine}), name + "-" + i + "-" + refine)
      if (candidates.some((c) => !c.blockers.length)) break
    }
    if (candidates.some((c) => !c.blockers.length)) break
  }
  if (candidates.some((c) => !c.blockers.length)) break
}
candidates.sort((a,b) => a.blockers.length-b.blockers.length)
console.log("BRANCH_RECOVERY", JSON.stringify({ net: nativeNet, connection: window.connection.name, bestBlockers: candidates[0]?.blockers, candidateCount: candidates.length }))
writeFileSync("carrier-candidates.json.gz", gzipSync(JSON.stringify(candidates)))
