import OrangeCrab from "../../full-boards/orangecrab/board"
import type { AutorouterDefinition } from "@tscircuit/props"
import { mkdirSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { gzipSync } from "node:zlib"
import { createElement } from "react"
import { Circuit, getSimpleRouteJsonFromCircuitJson } from "../../../core/lib"
import { Board } from "../../../core/lib/components/normal-components/Board/Board"
import { Group_getFanoutPourNetMap } from "../../../core/lib/components/primitive-components/Group/Group_getFanoutPourNetMap"
import { Group_filterSimpleRouteJsonForPhase } from "../../../core/lib/components/primitive-components/Group/Group_phasedAutoroutingUtils"
import { createBasicAutorouter } from "../../../core/tests/fixtures/createBasicAutorouter"
import type { Request } from "./routing-input"
import { plan } from "./plan-board"

const directory = resolve(process.argv[2])
mkdirSync(directory)
const circuit = new Circuit()

function save(name: string, snapshot: unknown): void {
  writeFileSync(
    resolve(directory, name + ".json.gz"),
    gzipSync(JSON.stringify(snapshot), { level: 1 }),
  )
}

// Collect all declared phase requests before any copper is added. A later
// phase can attach to earlier copper without changing the phase's ownership.
function getRequests(): Request {
  const board = circuit.children[0]
  if (!(board instanceof Board))
    throw Error("Expected a single standalone board")
  const plans = board._getRoutingPhasePlans()
  const props = board._parsedProps
  const minTraceWidth = Number(props.minTraceWidth ?? 0.15)
  const { simpleRouteJson: input } = getSimpleRouteJsonFromCircuitJson({
    db: circuit.db,
    subcircuitComponent: board,
    subcircuit_id: board.subcircuit_id,
    minTraceWidth,
    nominalTraceWidth: Number(
      props.defaultTraceWidth ?? props.nominalTraceWidth ?? minTraceWidth,
    ),
    fanoutPourNetMap: Group_getFanoutPourNetMap(board, plans),
  })
  const phases = plans.map((p) => ({
    srj: Group_filterSimpleRouteJsonForPhase(input, p),
  }))
  return { input, phases, elements: circuit.db.toArray() }
}

let pending: ReturnType<typeof plan> | undefined
const route = createBasicAutorouter(async (input) => {
  if (!pending) {
    const request = getRequests()
    pending = plan(request, directory)
  }
  const phase = pending.shift()
  const names = new Set(input.connections.map((c) => c.name))
  if (
    !phase ||
    phase.names.size !== names.size ||
    !phase.names.isSubsetOf(names)
  )
    throw Error("Unexpected change to phase connectivity")
  return phase.traces
})
// Props declares a run-based factory. Core's platform callbacks use the
// event-based GenericLocalAutorouter returned by createBasicAutorouter.
const router: AutorouterDefinition = {
  createAutorouter:
    route as unknown as AutorouterDefinition["createAutorouter"],
}
circuit.setPlatform({
  autorouterMap: { fanout: router, "bus-lanes": router, "auto-local": router },
})
circuit.on("autorouting:start", ({ phaseName, simpleRouteJson }) => {
  console.log("Routing", phaseName, simpleRouteJson?.connections.length)
  if (phaseName === "BUSES") save("memory", simpleRouteJson)
})
circuit.on("autorouting:error", (event) =>
  console.error("Routing failed", event.error),
)
circuit.add(createElement(OrangeCrab))
await circuit.renderUntilSettled()
const elements = circuit.getCircuitJson()
const errors = elements.filter((e) => e.type.endsWith("_error"))
console.log(
  "Finished",
  performance.now() / 1000,
  "seconds",
  errors.length,
  "errors",
)
if (!pending || pending.length || errors.length) {
  console.error(errors.slice(0, 3))
  throw Error("Routing did not complete")
}
writeFileSync(resolve(directory, "circuit.json"), JSON.stringify(elements))
