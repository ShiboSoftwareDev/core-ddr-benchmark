import type { BoardProps } from "@tscircuit/props"
import { Fragment } from "react"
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

export function GroundPlane({ route, net, parts, outline }: GroundPlaneProps) {
  const surfacePorts = new Set(
    parts.flatMap((part) =>
      part.pads
        .filter((pad) => pad.kind === "smd")
        .map((pad) => `.${part.name} > .${pad.pin}`),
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
      {route && (
        <autoroutingphase
          name="ground"
          phaseIndex={2}
          autorouter="fanout"
          connections={escapes.map(({ traceName }) => traceName)}
          fanoutPourNetMap={{ inner1: net.name }}
          fanoutRoutingLayers={["inner1"]}
        />
      )}
      {escapes.map(({ selector, traceName }) => (
        <Fragment key={traceName}>
          <trace
            name={traceName}
            from={selector}
            to={`net.${net.name}`}
            thickness={0.089}
            routingPhaseIndex={route ? 2 : undefined}
          />
        </Fragment>
      ))}
    </>
  )
}
