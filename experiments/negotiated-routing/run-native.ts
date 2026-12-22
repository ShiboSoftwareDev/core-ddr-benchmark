import { mkdirSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { gzipSync } from "node:zlib"
import type { AnyCircuitElement, PcbPort, SourcePort } from "circuit-json"
import { createElement } from "react"
import { Circuit } from "../../../core/lib"
import OrangeCrab from "../../full-boards/orangecrab/board"

type SourcePortId = SourcePort["source_port_id"]
type ConnectivityKey = NonNullable<
  SourcePort["subcircuit_connectivity_map_key"]
>
type PcbPortId = PcbPort["pcb_port_id"]

// Resolve equivalent pads from the exported schematic. The connectivity
// audit checks these groups against the original KiCad netlist.
function getTerminalGroups(
  elements: AnyCircuitElement[],
): { key: ConnectivityKey; pins: { id: PcbPortId }[] }[] {
  const keys = new Map<SourcePortId, ConnectivityKey>()
  for (const part of elements) {
    if (part.type === "source_port" && part.subcircuit_connectivity_map_key) {
      keys.set(part.source_port_id, part.subcircuit_connectivity_map_key)
    }
  }
  for (const part of elements) {
    if (part.type !== "source_component_internal_connection") continue
    const connected = new Set(part.source_port_ids.map((id) => keys.get(id)))
    connected.delete(undefined)
    if (connected.size > 1)
      throw Error("Internal connection spans different nets")
    const [key] = connected
    if (!key) continue
    for (const id of part.source_port_ids) keys.set(id, key)
  }
  const terminals = new Map<ConnectivityKey, { id: PcbPortId }[]>()
  for (const part of elements) {
    if (part.type !== "pcb_port") continue
    const key = keys.get(part.source_port_id)
    if (!key) continue
    const pins = terminals.get(key) ?? []
    pins.push({ id: part.pcb_port_id })
    terminals.set(key, pins)
  }
  return Array.from(terminals, ([key, pins]) => ({ key, pins }))
}

const directory = resolve(process.argv[2])
mkdirSync(directory)
const circuit = new Circuit()
circuit.on("autorouting:start", ({ phaseName, simpleRouteJson }) => {
  if (phaseName !== "BUSES" || !simpleRouteJson) return
  writeFileSync(
    resolve(directory, "memory.json.gz"),
    gzipSync(JSON.stringify(simpleRouteJson)),
  )
})
circuit.add(createElement(OrangeCrab))
await circuit.renderUntilSettled()

const elements = circuit.getCircuitJson()
writeFileSync(resolve(directory, "circuit.json"), JSON.stringify(elements))
const routingError = elements.find(
  (part) => part.type === "pcb_autorouting_error",
)
if (routingError) throw Error(routingError.message)

writeFileSync(
  resolve(directory, "terminal-groups.json"),
  JSON.stringify(getTerminalGroups(elements)),
)
