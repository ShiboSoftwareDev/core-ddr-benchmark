import type { BoardProps, BusProps } from "@tscircuit/props"
import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { Fragment } from "react"
import { NativePart, type NativePartData } from "../native-part"
import { Memory } from "./memory"
import { GroundPlane } from "./ground-plane"

export type BoardNet = {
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
const phases = ["other_signals", "power"]
const ground = source.traces.find((net) => net.nativeNet === "GND")!
const memory = source.traces.filter((net) => net.nativeNet.startsWith("RAM_"))
const remaining = source.traces.filter(
  (net) => net !== ground && !memory.includes(net),
)
const routableNets = remaining.filter((net) => net.path.length > 1)
const singlePinNets = remaining.filter((net) => net.path.length === 1)

export default function OrangeCrab({
  memoryOnly = false,
  ddrSignalLayers,
}: {
  memoryOnly?: boolean
  ddrSignalLayers?: BusProps["pcbAllowedLayers"]
}) {
  const memoryPhase = memoryOnly ? 0 : 1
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
        route={!memoryOnly}
        net={ground}
        parts={source.parts}
        outline={source.outline}
      />
      <Memory nets={memory} phaseIndex={memoryPhase} layers={ddrSignalLayers} />
      <autoroutingphase
        name="REMAINING"
        phaseIndex={memoryPhase + 1}
        autorouter="auto_local"
      />
      {!memoryOnly &&
        phases.map((phase, phaseIndex) => (
          <Fragment key={phase}>
            <autoroutingphase
              name={phase}
              phaseIndex={phaseIndex + 4}
              autorouter="auto_local"
              connections={remaining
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
            routingPhaseIndex={
              memoryOnly ? undefined : phases.indexOf(net.group) + 4
            }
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
