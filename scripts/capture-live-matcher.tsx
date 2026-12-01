import { mkdirSync, writeFileSync } from "node:fs"
import { gzipSync } from "node:zlib"
import { RootCircuit } from "tscircuit"
import { IcePiSbc } from "../circuits/icepi-sbc"

const circuit = new RootCircuit()
const outputDirectory = "routing-results"
mkdirSync(outputDirectory, { recursive: true })

function saveCapture(filename: string, capture: unknown) {
  writeFileSync(
    `${outputDirectory}/${filename}.json.gz`,
    gzipSync(JSON.stringify(capture)),
  )
}

const startedAt = performance.now()
const events: Record<string, unknown>[] = []
let phaseCount = 0
let initialCopper: { traces: number; vias: number; srjTraces: number } | undefined

function record(event: Record<string, unknown>) {
  const elapsedMs = Math.round(performance.now() - startedAt)
  events.push({ elapsedMs, ...event })
  console.log(JSON.stringify(events.at(-1)))
}

circuit.on("autorouting:start", (event) => {
  const srj = event.simpleRouteJson
  initialCopper ??= {
    traces: circuit.db.pcb_trace.list().length,
    vias: circuit.db.pcb_via.list().length,
    srjTraces: srj.traces?.length ?? 0,
  }
  phaseCount++
  saveCapture(`phase-${phaseCount}-input`, srj)
  record({
    event: event.type,
    phase: event.phaseName,
    connections: srj.connections.length,
    obstacles: srj.obstacles.length,
    preloadedTraces: srj.traces?.length ?? 0,
  })
})
circuit.on("autorouting:end", (event) => {
  saveCapture(`phase-${phaseCount}-output`, event.simpleRouteJson)
  record({ event: event.type, phase: event.phaseName, traces: event.simpleRouteJson.traces?.length ?? 0 })
  if(event.phaseName==="DDR") {
    saveCapture("memory-circuit",circuit.getCircuitJson())
    writeFileSync(`${outputDirectory}/memory-phase.json`,JSON.stringify({initialCopper,phaseCount}))
  }
})
circuit.on("autorouting:error", (event) => {
  record({ event: event.type, phase: event.phaseName, error: event.error?.message })
})
circuit.on("solver:started", (event) => {
  if (event.solverName === "FanoutSolver") saveCapture("fanout-" + phaseCount, event.solverConstructorArgs ?? [event.solverParams])
  record({ event: event.type, solver: event.solverName, component: event.componentName })
})
circuit.on("solver:ended", (event) => {
  record({
    event: event.type,
    solver: event.solverName,
    solved: event.solved,
    failed: event.failed,
    iterations: event.iterations,
    error: event.error,
  })
})

globalThis.onPhysicalMemoryMatch=problem=>{
 if(initialCopper?.traces!==0||initialCopper?.vias!==0||initialCopper?.srjTraces!==0) throw Error("A live run started with pre-existing traces")
 saveCapture("joint-problem",problem)
 saveCapture("live-source",circuit.getCircuitJson())
 console.log("DEFAULT_SDK_HANDOFF",JSON.stringify({initialCopper,phaseCount,fixed:problem.input.traces.length,geometry:problem.routedTraces.length,buses:problem.input.buses.length,heights:problem.input.copperLayerDepthsMm}))
 process.exit(0)
}
circuit.add(<IcePiSbc />)
await circuit.renderUntilSettled()
const circuitJson = circuit.getCircuitJson()
saveCapture("circuit", circuitJson)
const summary = {
  initialCopper,
  footprints: circuit.db.pcb_component.list().length,
  nets: circuit.db.source_net.list().length,
  buses: circuit.db.source_bus.list().length,
  traces: circuit.db.pcb_trace.list().length,
  vias: circuit.db.pcb_via.list().length,
  routingErrors: circuit.db.pcb_autorouting_error.list().map((error) => error.message),
  constraintMessages: circuitJson
    .filter((element) => element.type === "pcb_bus_routing_constraint_warning")
    .map((warning) => warning.message),
}
writeFileSync(`${outputDirectory}/summary.json`, JSON.stringify(summary, null, 2))
writeFileSync(`${outputDirectory}/events.json`, JSON.stringify(events, null, 2))
console.log(JSON.stringify(summary, null, 2))
if (
  summary.footprints !== 280 || summary.nets !== 247 || summary.buses !== 18 ||
  initialCopper?.traces !== 0 || initialCopper?.vias !== 0 || initialCopper?.srjTraces !== 0
) {
  throw new Error("The cold run did not start from the full iCE/Pi placement and empty copper.")
}
