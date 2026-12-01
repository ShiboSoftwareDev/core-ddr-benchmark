import type { BusProps, CopperPourProps } from "@tscircuit/props"
import { Fragment } from "react"
import { NativePart } from "../native-part"
import source from "./source.json"

const byteGroups = ["byte0", "byte1"]
const phases = ["plane_escape", ...byteGroups, "ddr_remaining", "board"]
const bgaParts = source.parts.filter(
  (part) => part.name === "U3" || part.name === "U4",
)
const signalLayers = source.signalLayers as BusProps["pcbAllowedLayers"]

// The FPGA and DDR3 escape to the inner1 ground plane and inner3 supply islands.
const ground = source.nets.find((net) => net.nativeName === "GND")!
const supplyNets = [
  ...new Set(
    source.planeIntent.zones
      .filter((zone) => zone.layer === "inner3" && zone.unbroken)
      .map((zone) => zone.netName),
  ),
]
const planeNets = new Set([ground.name, ...supplyNets])
const fanoutPourNetMap = { inner1: ground.name, inner3: supplyNets }

const positions = new Map<string, { x: number; y: number }>()
for (const part of source.parts) {
  for (const pad of part.pads) {
    if (!pad.pin) continue
    positions.set(`.${part.name} > .${pad.pin}`, {
      x: part.x + pad.x,
      y: part.y + pad.y,
    })
  }
}

function getPhaseIndex(net: (typeof source.nets)[number]) {
  if (net.group === "board" && planeNets.has(net.name))
    return phases.indexOf("plane_escape")
  return phases.indexOf(net.group)
}

function getEscapeName(member: string) {
  const [part, pin] = member.slice(1).split(" > .")
  return `ESC_${part}_${pin}`
}

function getSignalEscapeTarget(member: string, members: string[]) {
  const component = member.split(" > ")[0] + " > "
  const others = members.filter((candidate) => candidate !== member)
  const external = others.filter(
    (candidate) => !candidate.startsWith(component),
  )
  const candidates = external.length ? external : others
  if (candidates.length === 0)
    throw new Error(`No signal endpoint for ${member}`)
  const origin = positions.get(member)!
  const distance = (candidate: string) => {
    const pad = positions.get(candidate)!
    return Math.hypot(pad.x - origin.x, pad.y - origin.y)
  }
  return candidates.reduce((nearest, candidate) =>
    distance(candidate) < distance(nearest) ? candidate : nearest,
  )
}

export default function OrangeCrab() {
  return (
    <board
      title={`${source.title} — full circuit`}
      width={source.width}
      height={source.height}
      outline={source.outline}
      layers={6}
      schematicDisabled
      placementDrcChecksDisabled
      routeRemaining={false}
      isViaInPadAllowed={false}
      allowBlindAndBuriedVias={false}
      minTraceWidth={Math.min(
        ...source.nets.filter((net) => net.routable).map((net) => net.width),
      )}
      minTraceToPadEdgeClearance={source.rules.appliedGlobalClearance}
      minViaEdgeToPadEdgeClearance={source.rules.appliedGlobalClearance}
      minViaPadDiameter={source.rules.viaPad}
      minViaHoleDiameter={source.rules.viaDrill}
      pcbStyle={{
        viaPadDiameter: source.rules.viaPad,
        viaHoleDiameter: source.rules.viaDrill,
      }}
    >
      {source.parts.map((part) => {
        if (!bgaParts.includes(part))
          return <NativePart key={part.name} part={part} />
        const prefix = `.${part.name} > .`
        return (
          <Fragment key={part.name}>
            <fanout
              name={`FANOUT_${part.name}`}
              pcbX={part.x}
              pcbY={part.y}
              padding={0.7}
              autorouter="fanout"
              fanoutPourNetMap={fanoutPourNetMap}
              fanoutRoutingLayers={signalLayers}
            >
              <NativePart part={{ ...part, x: 0, y: 0 }} />
              {source.nets
                .filter((net) => net.routable && planeNets.has(net.name))
                .flatMap((net) =>
                  net.members
                    .filter((member) => member.startsWith(prefix))
                    .map((member) => (
                      <Fragment key={member}>
                        <trace
                          name={getEscapeName(member)}
                          from={member}
                          to={`net.${net.name}`}
                          thickness={net.escapeWidth}
                        />
                      </Fragment>
                    )),
                )}
            </fanout>
          </Fragment>
        )
      })}
      {bgaParts.flatMap((part) =>
        source.nets
          .filter((net) => net.routable && !planeNets.has(net.name))
          .flatMap((net) =>
            net.members
              .filter((member) => member.startsWith(`.${part.name} > .`))
              .map((member) => (
                <Fragment key={member}>
                  <trace
                    name={getEscapeName(member)}
                    from={member}
                    to={getSignalEscapeTarget(member, net.members)}
                    thickness={net.escapeWidth}
                    routingPhaseIndex={getPhaseIndex(net)}
                  />
                </Fragment>
              )),
          ),
      )}
      {phases.map((phase, phaseIndex) => (
        <Fragment key={phase}>
          <autoroutingphase
            name={phase}
            phaseIndex={phaseIndex}
            autorouter={byteGroups.includes(phase) ? "bus_lanes" : "auto_local"}
          />
        </Fragment>
      ))}
      {source.nets.map((net) => (
        <Fragment key={net.name}>
          <net
            name={net.name}
            connectsTo={net.members}
            nominalTraceWidth={net.width}
            isGroundNet={net.isGround}
            routingPhaseIndex={net.routable ? getPhaseIndex(net) : undefined}
          />
        </Fragment>
      ))}
      {source.planeIntent.zones.flatMap((zone) =>
        zone.outlines.map((outline, index) => (
          <Fragment key={`${zone.name}_${index}`}>
            <copperpour
              name={`${zone.name}_${index}`}
              connectsTo={`net.${zone.netName}`}
              layer={zone.layer as CopperPourProps["layer"]}
              outline={outline}
              clearance={zone.clearance}
              boardEdgeMargin={source.rules.appliedGlobalClearance}
              unbroken={zone.unbroken}
              useThermalReliefs={zone.useThermalReliefs}
            />
          </Fragment>
        )),
      )}
      {byteGroups.map((group) => (
        <Fragment key={group}>
          <bus
            name={`DDR_BUS_${group}`}
            connections={source.nets
              .filter((net) => net.group === group)
              .map((net) =>
                getEscapeName(
                  net.members.find((member) => member.startsWith(".U3 > ."))!,
                ),
              )}
            routingPhaseIndex={phases.indexOf(group)}
            pcbAllowedLayers={signalLayers}
          />
        </Fragment>
      ))}
    </board>
  )
}
