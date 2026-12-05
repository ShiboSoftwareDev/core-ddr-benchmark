import type { ReactElement } from "react"
import type { BusProps } from "@tscircuit/props"
import type { DdrPairPaths } from "./ddr-pair-paths"

/** Named trunks select the timing endpoints. Their original passive terminals
 * stay connected through explicit taps in the remaining-routing phase. */
export function NativePairPaths({
  pair,
  trunkPhaseIndex,
  tapPhaseIndex,
  allowedLayers,
}: {
  pair: DdrPairPaths
  trunkPhaseIndex: number
  tapPhaseIndex: number
  allowedLayers: BusProps["pcbAllowedLayers"]
}): ReactElement {
  return (
    <>
      {pair.paths.map((path) => (
        <trace
          key={path.name}
          name={path.name}
          from={path.from}
          to={path.to}
          thickness={path.width}
          routingPhaseIndex={trunkPhaseIndex}
        />
      ))}
      {pair.paths.flatMap((path) =>
        path.taps.map((to, index) => (
          <trace
            key={`${path.name}_tap_${index}`}
            name={`${path.name}_tap_${index}`}
            from={path.to}
            to={to}
            thickness={path.width}
            routingPhaseIndex={tapPhaseIndex}
          />
        )),
      )}
      <bus
        name={`${pair.name}_matching`}
        connections={pair.paths.map((path) => path.name)}
        maxLengthSkew={pair.maxLengthSkew}
        pcbAllowedLayers={allowedLayers}
        routingPhaseIndex={trunkPhaseIndex}
      />
      <differentialpair
        name={pair.name}
        positiveConnection={pair.paths[0].name}
        negativeConnection={pair.paths[1].name}
        maxLengthSkew={pair.maxLengthSkew}
      />
    </>
  )
}
