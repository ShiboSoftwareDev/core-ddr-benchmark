import type { ReactElement } from "react"
import type { BoardProps, BusProps } from "@tscircuit/props"
import { NativePart } from "./native-part"
import { NativePairPaths } from "./native-pair-paths"
import { getDdrPairPaths } from "./ddr-pair-paths"
import { getDdrRoutingBuses } from "./ddr-constraints"

type DdrSource = {
  id: string
  title: string
  width: number
  height: number
  layers: BoardProps["layers"]
  rules: {
    widths: number[]
    appliedGlobalClearance: number
    viaPad: number
    viaDrill: number
  }
  signalLayers: BusProps["pcbAllowedLayers"]
  parts: Parameters<typeof NativePart>[0]["part"][]
  traces: {
    name: string
    nativeNet: string
    /** Unordered native net members; the fixture retains its legacy field name. */
    path: string[]
    width: number
    group: string
  }[]
  requestedNames?: string[]
  routeByteGroupsTogether?: boolean
}

type RoutingGroup = string
type PortSelector = DdrSource["traces"][number]["path"][number]

/** Native placements in board-world mm, +X right, +Y up, +Z above.
 * Preserve all pads on the DDR components; route byte groups before remaining nets.
 */
export function NativeDdrBoard({
  source,
  dataOnly = false,
  geometryOnly = false,
  matchLengths = true,
}: {
  source: DdrSource
  dataOnly?: boolean
  geometryOnly?: boolean
  matchLengths?: boolean
}): ReactElement {
  const activeTraces = source.requestedNames
    ? source.traces.filter((trace) =>
        source.requestedNames!.includes(trace.name),
      )
    : source.traces
  const activeNames = new Set(activeTraces.map((trace) => trace.name))
  const pairPaths = matchLengths && !dataOnly ? getDdrPairPaths({ ...source, traces: activeTraces }) : []
  const selectedPaths = pairPaths.flatMap((pair) => pair.paths)
  const selectedTraceNames = new Set(selectedPaths.map((path) => path.nativeTraceName))
  const selectedPorts = new Set(selectedPaths.flatMap((path) => [path.from, path.to, ...path.taps]))
  const bytes = [...new Set(activeTraces.map((trace) => trace.group))]
    .filter((group) => group !== "remaining" && group !== "preflight")
    .sort()
  const preflight = activeTraces.some((trace) => trace.group === "preflight")
    ? ["preflight"]
    : []
  const phaseNameByGroup = new Map<RoutingGroup, string>(
    ["preflight", ...bytes, "remaining"].map((group) => [group, group]),
  )
  const matchingBuses = matchLengths ? getDdrRoutingBuses({ ...source, traces: activeTraces }) : []
  const groupByConnection = new Map<PortSelector, RoutingGroup>()
  for (const bus of matchingBuses) {
    for (const connection of bus.connections) {
      const previousGroup = groupByConnection.get(connection)
      if (previousGroup) {
        const previousPhase = phaseNameByGroup.get(previousGroup)
        const sharedPhase = phaseNameByGroup.get(bus.group)!
        for (const [group, phase] of phaseNameByGroup) {
          if (phase === previousPhase) phaseNameByGroup.set(group, sharedPhase)
        }
      }
      groupByConnection.set(connection, bus.group)
    }
  }
  if (source.routeByteGroupsTogether) {
    for (const group of bytes) phaseNameByGroup.set(group, "bytes")
  }
  const groups = dataOnly ? bytes : [...preflight, ...bytes, "remaining"]
  const bytePhases = new Set(bytes.map((group) => phaseNameByGroup.get(group)!))
  const tracePhases = new Map(activeTraces.map((trace) => [trace.name, phaseNameByGroup.get(trace.group)!]))
  const buses: ReturnType<typeof getDdrRoutingBuses> = matchLengths
    ? matchingBuses.filter((bus) => groups.includes(bus.group))
    : bytes.map((group) => ({
        name: `DDR_BUS_${group}`, group,
        connections: activeTraces.filter((trace) => trace.group === group).map((trace) => trace.path[0]),
      }))
  const busPhases = new Map(buses.map((bus) => [bus.name, phaseNameByGroup.get(bus.group)!]))
  const matchingPhases: string[] = []
  if (!dataOnly) for (const bus of buses) {
    if (bus.maxLengthSkew === undefined && bus.minLength === undefined && bus.maxLength === undefined) continue
    const members = activeTraces.filter((trace) => trace.path.some((selector) => bus.connections.includes(selector)))
    const byte = members.find((trace) => bytes.includes(trace.group))
    const physicalByte = bytes.includes(bus.group) ? bus.group : byte?.group
    const phase = physicalByte ? phaseNameByGroup.get(physicalByte)! : `match_${bus.group}`
    for (const trace of members) tracePhases.set(trace.name, phase)
    busPhases.set(bus.name, phase)
    bytePhases.add(phase)
    if (!physicalByte) matchingPhases.push(phase)
  }
  const phases = [...new Set([
    ...groups.filter((group) => group !== "remaining").map((group) => phaseNameByGroup.get(group)!),
    ...matchingPhases,
    ...(dataOnly ? [] : ["remaining"]),
  ])].filter((phase) => activeTraces.some((trace) => tracePhases.get(trace.name) === phase))
  if (pairPaths.length) {
    const remainingPhase = phases.indexOf("remaining")
    phases.splice(remainingPhase, 0, "matched_pair_paths")
    bytePhases.add("matched_pair_paths")
  }
  return (
    <board
      title={source.title}
      width={source.width}
      height={source.height}
      layers={source.layers}
      schematicDisabled
      routingDisabled={geometryOnly}
      routeRemaining={false}
      isViaInPadAllowed={false}
      minTraceWidth={Math.min(...source.rules.widths)}
      minTraceToPadEdgeClearance={source.rules.appliedGlobalClearance}
      minViaEdgeToPadEdgeClearance={source.rules.appliedGlobalClearance}
      minViaPadDiameter={source.rules.viaPad}
      minViaHoleDiameter={source.rules.viaDrill}
    >
      {source.parts.map((part) => (
        <NativePart key={part.name} part={part} />
      ))}
      {phases.map((group, phaseIndex) => (
        <autoroutingphase
          key={group}
          name={group}
          phaseIndex={phaseIndex}
          autorouter={bytePhases.has(group) ? "bus_lanes" : "auto_local"}
          connections={activeTraces
            .filter((trace) => tracePhases.get(trace.name) === group)
            .flatMap((trace) => trace.path).filter((selector) => !selectedPorts.has(selector))}
        />
      ))}
      {source.traces.map((trace) => (
        <net
          key={trace.name}
          name={trace.name}
          connectsTo={trace.path}
          nominalTraceWidth={trace.width}
          routingPhaseIndex={
            activeNames.has(trace.name) && groups.includes(trace.group) && !selectedTraceNames.has(trace.name)
              ? phases.indexOf(tracePhases.get(trace.name)!)
              : undefined
          }
        />
      ))}
      {buses.map(({ group, ...bus }) => (
        <bus
          key={bus.name}
          {...bus}
          routingPhaseIndex={phases.indexOf(busPhases.get(bus.name)!)}
          pcbAllowedLayers={source.signalLayers}
        />
      ))}
      {pairPaths.map((pair) => <NativePairPaths
        key={pair.name}
        pair={pair}
        trunkPhaseIndex={phases.indexOf("matched_pair_paths")}
        tapPhaseIndex={phases.indexOf("remaining")}
        allowedLayers={source.signalLayers}
      />)}
      <pcbnotetext
        pcbY={source.height / 2 - 0.8}
        fontSize={0.5}
        text={`${source.title}: ${dataOnly ? activeTraces.filter((trace) => trace.group !== "remaining").length : activeTraces.length} DDR nets requested`}
      />
      <pcbnotetext
        pcbY={-source.height / 2 + 0.8}
        fontSize={0.45}
        text="Native geometry; no via-in-pad. Bus bytes, then remaining signals. Timing unqualified."
      />
    </board>
  )
}
