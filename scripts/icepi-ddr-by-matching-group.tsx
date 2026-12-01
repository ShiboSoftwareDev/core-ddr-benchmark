import { Fragment } from "react"
import { getDdrNetEndpoints } from "./ddr-signals"
import { getIcePiDdrBuses, getIcePiTraceName } from "./get-icepi-ddr-buses"
import type { DdrSource } from "./native-ddr-board"

export function IcePiDdrRouting({ source }: { source: DdrSource }) {
  const buses = getIcePiDdrBuses(source)
  const phases = source.traces.map((trace) => new Set([getIcePiTraceName(trace.name)]))
  for (const bus of buses) {
    const names = [...bus.connections, ...(bus.lengthMatchTo ?? [])]
    const related = phases.filter((phase) => names.some((name) => phase.has(name)))
    const first = related[0]
    if (!first) throw new Error("Bus has no matching traces: " + bus.name)
    for (const phase of related.slice(1)) {
      for (const name of phase) first.add(name)
      phases.splice(phases.indexOf(phase), 1)
    }
  }
  const phaseOf = (name: string) => phases.findIndex((phase) => phase.has(name))
  const autorouter = process.env.ICEPI_DDR_STRATEGY === "grouped-default" ? "auto_local" : "bus_lanes"
  console.log("DDR_PHASE_MEMBERS", phases.map((phase) => phase.size))
  return <>
    {phases.map((phase, phaseIndex) => (
      <autoroutingphase key={phaseIndex} name={`DDR group ${phaseIndex+1}`} phaseIndex={phaseIndex}
        autorouter={autorouter} connections={source.traces.filter((trace) => phase.has(getIcePiTraceName(trace.name))).flatMap((trace) => trace.path)} />
    ))}
    {source.traces.map((trace) => {
      const terminals = getDdrNetEndpoints(source, trace)
      const branches = trace.path.filter((pin) => !terminals.includes(pin))
      const name = getIcePiTraceName(trace.name)
      const phaseIndex = phaseOf(name)
      return <Fragment key={trace.name}>
        <net name={trace.name} connectsTo={branches} nominalTraceWidth={trace.width} routingPhaseIndex={phaseIndex} />
        <trace name={name} path={[...terminals, `net.${trace.name}`]} routingPhaseIndex={phaseIndex} />
      </Fragment>
    })}
    {buses.map((bus) => (
      <bus key={bus.name} {...bus} pcbAllowedLayers={source.signalLayers} routingPhaseIndex={phaseOf(bus.connections[0])} />
    ))}
  </>
}
