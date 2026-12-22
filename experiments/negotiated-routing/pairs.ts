import { getBusLanesInputFromSrj } from "../../../core/lib/utils/autorouting/get-bus-lanes-input-from-srj"
import { BusLanesPipelineSolver } from "../../../bus-lanes-solver/lib"
import type { Request } from "./routing-input"

export function routePairs(
  { phases }: Request,
  protectedSites: { x: number; y: number }[] = [],
) {
  const stage = phases.findIndex((p) => p.srj.differentialPairs?.length)
  if (stage < 0) return []
  const input = getBusLanesInputFromSrj(phases[stage]!.srj)
  const rails = new Set(
    input.differentialPairs!.flatMap((p) => p.connectionNames),
  )
  const pairs = {
    ...input,
    obstacles: [
      ...input.obstacles,
      ...protectedSites.map((center) => ({
        type: "rect" as const,
        shape: "circle" as const,
        center,
        width: input.minViaPadDiameter!,
        height: input.minViaPadDiameter!,
        layers: [
          "top",
          ...Array.from(
            { length: input.layerCount - 2 },
            (_, i) => "inner" + (i + 1),
          ),
          "bottom",
        ],
        connectedTo: [],
      })),
    ],
    buses: input.buses
      ?.map((b) => ({
        ...b,
        connectionNames: b.connectionNames.filter((c) => rails.has(c)),
        lengthMatchingPaths: b.lengthMatchingPaths?.filter((p) =>
          rails.has(p.connectionName),
        ),
      }))
      .filter((b) => b.connectionNames.length > 1),
    connections: input.connections.filter((c) => rails.has(c.name)),
  }
  const solver = new BusLanesPipelineSolver(pairs)
  solver.solve()
  if (!solver.solved) throw Error(solver.error ?? "Pair routing failed")
  return solver.traces.map((trace) => {
    if (!trace.connection_name) throw Error("Missing pair connection")
    return { ...trace, connection_name: trace.connection_name }
  })
}
