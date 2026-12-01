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
type Candidate = { trace: Trace; from: string; blockers: string[] }
function readOptions(carrierIndex: number): Candidate[] {
  const path = `options/carrier-options-${carrierIndex}/carrier-candidates.json.gz`
  return JSON.parse(gunzipSync(readFileSync(path)).toString())
}
const free = [...pendingNames].flatMap((_, i) => readOptions(i).filter((candidate) => !candidate.blockers.length).map((candidate) => candidate.trace))
for (const trace of free) {
  if (trace.pcb_trace_id !== window.trace.pcb_trace_id && !complete.some((other) => other.pcb_trace_id === trace.pcb_trace_id)) complete.push(trace)
}
const recorded: Candidate[] = []
const geometryKeys = new Set<string>()
function consider(trace: Trace | undefined, from: string) {
  if (!trace) return
  const nominal = copper.prepareNominal(trace)
  const key = JSON.stringify(nominal.route)
  if (geometryKeys.has(key)) return
  geometryKeys.add(key)
  if (!copper.meetsWindow(window!, nominal) || copper.hasConflict(nominal, fixed)) return
  const blockers = copper.conflicts(nominal, complete).map((t) => t.pcb_trace_id)
  recorded.push({ trace: nominal, blockers, from })
  console.log("SCORED", JSON.stringify({ net: nativeNet, blockers, from }))
}
for (const candidate of readOptions(Number(process.argv[2]))) consider(candidate.trace, candidate.from)
const tried = new Set<string>()
let attempts = 0
while (attempts < 50 && !recorded.some((candidate) => candidate.blockers.length === 0)) {
  recorded.sort((a,b) => a.blockers.length-b.blockers.length)
  const next = recorded.flatMap((candidate) => candidate.blockers.map((preserve) => ({candidate, preserve})))
    .find(({candidate,preserve}) => !tried.has([...candidate.blockers].sort().join(",") + "|" + preserve))
  if (!next) break
  const { candidate, preserve } = next
  tried.add([...candidate.blockers].sort().join(",") + "|" + preserve)
  attempts++
  const released = new Set(candidate.blockers.filter((id) => id !== preserve))
  const obstacles = [...fixed, ...complete.filter((t) => !released.has(t.pcb_trace_id))]
  for (const seed of [candidate.trace,window.trace]) {
    consider(copper.plan(window, {trace: seed, obstacles, refine: false}), "keep-" + preserve)
    if (recorded.some((c) => c.blockers.length < candidate.blockers.length)) break
    consider(copper.plan(window, {trace: seed, obstacles, refine: true}), "refine-" + preserve)
    if (recorded.some((c) => c.blockers.length < candidate.blockers.length)) break
  }
}
recorded.sort((a,b) => a.blockers.length-b.blockers.length)
console.log("MINIMUM_RELEASE", JSON.stringify({ net:nativeNet, best:recorded[0]?.blockers, attempts, candidates:recorded.length }))
writeFileSync("carrier-candidates.json.gz", gzipSync(JSON.stringify(recorded)))
if (recorded.length) {
  const best = recorded[0]
  const released = new Set(best.blockers)
  const retained = [...fixed, best.trace, ...complete.filter((t) => !released.has(t.pcb_trace_id))]
  const replacements: Trace[] = [best.trace]
  const lost: string[] = []
  for (const id of released) {
    const neighbor = windows.find((w) => w.trace.pcb_trace_id === id)!
    let placed: Trace | undefined
    for (const traces of [previous, control, problem.routedTraces]) {
      const trace = traces.find((t) => t.pcb_trace_id === id)!
      if (copper.meetsWindow(neighbor, trace) && !copper.hasConflict(trace, retained)) placed = trace
      else placed = copper.plan(neighbor, {trace, obstacles:retained, refine:false}) ?? copper.plan(neighbor, {trace, obstacles:retained, refine:true})
      if (placed) break
    }
    if (placed) {
      replacements.push(placed)
      retained.push(placed)
    } else lost.push(id)
  }
  console.log("RECONNECTED", JSON.stringify({net:nativeNet, affected:best.blockers, remaining:lost}))
  writeFileSync("regional-replacements.json.gz", gzipSync(JSON.stringify(replacements)))
}
