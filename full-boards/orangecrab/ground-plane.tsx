import type { BoardProps } from "@tscircuit/props"
import { Fragment, type ReactElement } from "react"
import type { NativePartData } from "../native-part"

type GroundPlaneProps = {
  route: boolean
  net: {
    name: string
    width: number
    endpoints: { ref: string; pin: string }[]
  }
  parts: NativePartData[]
  outline: NonNullable<BoardProps["outline"]>
}

export function GroundPlane({
  route,
  net,
  parts,
  outline,
}: GroundPlaneProps): ReactElement {
  type PortSelector = string
  const surfacePorts = new Map<PortSelector, NativePartData["layer"]>(
    parts.flatMap((part) =>
      part.pads
        .filter((pad) => pad.kind === "smd" && pad.pin)
        .map((pad) => [`.${part.name} > .${pad.pin}`, part.layer] as const),
    ),
  )
  const groundPorts = net.endpoints.map(({ ref, pin }) => ({
    selector: `.${ref} > .${pin}`,
    traceName: `GND_${ref}_${pin}`,
  }))
  const escapes = groundPorts.filter(({ selector }) =>
    surfacePorts.has(selector),
  )
  const platedPorts = groundPorts.filter(
    ({ selector }) => !surfacePorts.has(selector),
  )

  // The back-side decouplers have to escape before signal vias fence
  // them in. Leave the top-side package grid to Bus Lanes first.
  const phases = { bottom: 0, top: 3 }
  return (
    <>
      <net
        name={net.name}
        isGroundNet
        nominalTraceWidth={net.width}
        connectsTo={platedPorts.map(({ selector }) => selector)}
      />
      <copperpour
        name="ground_plane"
        connectsTo={`net.${net.name}`}
        layer="inner1"
        outline={outline}
        clearance={0.1}
        boardEdgeMargin={0.2}
        unbroken
        useThermalReliefs={false}
      />
      {route &&
        (["bottom", "top"] as const).map((side) => (
          <Fragment key={side}>
            <autoroutingphase
              name={`ground_${side}`}
              phaseIndex={phases[side]}
              autorouter="fanout"
              connections={escapes
                .filter(({ selector }) => surfacePorts.get(selector) === side)
                .map(({ traceName }) => traceName)}
              fanoutPourNetMap={{ inner1: net.name }}
              fanoutRoutingLayers={["inner1"]}
            />
          </Fragment>
        ))}
      {escapes.map(({ selector, traceName }) => (
        <Fragment key={traceName}>
          <trace
            name={traceName}
            from={selector}
            to={`net.${net.name}`}
            thickness={0.089}
            routingPhaseIndex={
              route ? phases[surfacePorts.get(selector)!] : undefined
            }
          />
        </Fragment>
      ))}
    </>
  )
}
