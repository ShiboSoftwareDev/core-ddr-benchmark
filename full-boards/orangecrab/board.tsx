import type { BoardProps, BusProps } from "@tscircuit/props"
import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { Fragment } from "react"
import { NativePart, type NativePartData } from "../native-part"
import { GroundPlane } from "./ground-plane"

type BoardNet = {
  nativeNet: string
  endpoints: { ref: string; pin: string }[]
  name: string
  path: string[]
  width: number
  group: string
}

type OrangeCrabSource = {
  width: number
  height: number
  outline: { x: number; y: number }[]
  layers: BoardProps["layers"]
  signalLayers: BusProps["pcbAllowedLayers"]
  rules: {
    minTraceWidth: number
    appliedGlobalClearance: number
    viaPad: number
    viaDrill: number
  }
  parts: NativePartData[]
  traces: BoardNet[]
}

const source: OrangeCrabSource = JSON.parse(
  gunzipSync(
    readFileSync(new URL("./source.json.gz", import.meta.url)),
  ).toString(),
)
const byteGroups = ["byte0", "byte1"]
const phases = [...byteGroups, "remaining", "other_signals", "power"]
const ground = source.traces.find((net) => net.nativeNet === "GND")!
const signalAndPowerNets = source.traces.filter((net) => net !== ground)
const routableNets = signalAndPowerNets.filter((net) => net.path.length > 1)
const singlePinNets = signalAndPowerNets.filter((net) => net.path.length === 1)

export default function OrangeCrab() {
  return (
    <board
      title="OrangeCrab r0.2.1 — spaced peripheral placement"
      width={source.width}
      height={source.height}
      outline={source.outline}
      layers={source.layers}
      schematicDisabled
      routeRemaining={false}
      isViaInPadAllowed={false}
      minTraceWidth={source.rules.minTraceWidth}
      minTraceToPadEdgeClearance={source.rules.appliedGlobalClearance}
      minViaEdgeToPadEdgeClearance={source.rules.appliedGlobalClearance}
      minPadEdgeToPadEdgeClearance={source.rules.appliedGlobalClearance}
      minViaPadDiameter={source.rules.viaPad}
      minViaHoleDiameter={source.rules.viaDrill}
      autorouter={{ local: true, serverCacheEnabled: false }}
    >
      {source.parts.map((part) => (
        <NativePart key={part.name} part={part} />
      ))}
      <GroundPlane
        net={ground}
        parts={source.parts}
        outline={source.outline}
        boardEdgeMargin={source.rules.appliedGlobalClearance}
      />
      {phases.map((phase, phaseIndex) => (
        <Fragment key={phase}>
          <autoroutingphase
            name={phase}
            phaseIndex={phaseIndex + 1}
            autorouter={byteGroups.includes(phase) ? "bus_lanes" : "auto_local"}
            connections={signalAndPowerNets
              .filter((net) => net.group === phase)
              .flatMap((net) => net.path)}
          />
        </Fragment>
      ))}
      {routableNets.map((net) => (
        <Fragment key={net.name}>
          <net
            name={net.name}
            connectsTo={net.path}
            nominalTraceWidth={net.width}
            routingPhaseIndex={phases.indexOf(net.group) + 1}
          />
        </Fragment>
      ))}
      {byteGroups.map((byte, phaseIndex) => (
        <Fragment key={byte}>
          <bus
            name={`DDR_BUS_${byte}`}
            routingPhaseIndex={phaseIndex + 1}
            pcbAllowedLayers={source.signalLayers?.filter(
              (layer) => layer !== "inner1",
            )}
            connections={routableNets
              .filter((net) => net.group === byte)
              .map((net) => net.path[0])}
          />
        </Fragment>
      ))}
      {singlePinNets.map((net) => (
        <Fragment key={net.name}>
          <net
            name={net.name}
            connectsTo={net.path}
            nominalTraceWidth={net.width}
          />
        </Fragment>
      ))}
    </board>
  )
}
