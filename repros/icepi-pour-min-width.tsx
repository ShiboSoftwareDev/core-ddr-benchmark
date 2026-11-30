import type { AnyCircuitElement } from "circuit-json"
import { writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { resolve } from "node:path"
import { cloneElement } from "react"
import { IcePiSbc } from "../circuits/icepi-sbc"

// Show the top ground pour between the H3 processor's 0.65 mm pitch balls before routing.
export default function IcePiPourMinWidth() {
  return cloneElement(IcePiSbc(), { routingDisabled: true })
}

if (import.meta.main) {
  const [runtime] = process.argv.slice(2)
  if (!runtime) throw new Error("Expected the tscircuit runtime directory")
  const load = createRequire(resolve(runtime, "package.json"))
  const { RootCircuit } = await import(load.resolve("tscircuit"))
  const { convertCircuitJsonToPcbSvg } = await import(
    load.resolve("circuit-to-svg")
  )
  const circuit = new RootCircuit()
  circuit.add(<IcePiPourMinWidth />)
  await circuit.renderUntilSettled()
  const viewport = { minX: 14, maxX: 17.25, minY: -4.2, maxY: -0.95 }
  const circuitJson: AnyCircuitElement[] = circuit.getCircuitJson()
  const ground = circuitJson.find(
    (element) => element.type === "source_net" && element.name === "GND",
  )
  if (ground?.type !== "source_net")
    throw new Error("Expected the board's ground net")
  const topCopper = circuitJson.filter((element) => {
    if (element.type === "pcb_board") return true
    if (element.type === "pcb_copper_pour")
      return (
        element.layer === "top" &&
        element.source_net_id === ground.source_net_id
      )
    return (
      element.type === "pcb_smtpad" &&
      element.shape === "circle" &&
      element.layer === "top" &&
      element.x >= viewport.minX &&
      element.x <= viewport.maxX &&
      element.y >= viewport.minY &&
      element.y <= viewport.maxY
    )
  })
  const svg = convertCircuitJsonToPcbSvg(topCopper, {
    viewport,
    layer: "top",
    width: 480,
    height: 480,
    backgroundColor: "white",
    includeVersion: false,
  })
  writeFileSync(
    new URL("./__snapshots__/icepi-pour-min-width.snap.svg", import.meta.url),
    svg,
  )
}
