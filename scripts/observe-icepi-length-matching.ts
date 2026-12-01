import { AutoroutingPipelineSolver9_PreloadedTraceGraph } from "@tscircuit/capacity-autorouter"

type RoutePoint = { x: number; y: number; z: number; pcb_port_id?: string }
type RoutedBranch = {
  connectionName: string
  rootConnectionName?: string
  startPcbPortId?: string
  endPcbPortId?: string
  route: RoutePoint[]
}

function measureBranch(branch: RoutedBranch) {
  const lengthMm = branch.route.slice(1).reduce((length, point, index) => {
    const previous = branch.route[index]
    return length + Math.hypot(point.x - previous.x, point.y - previous.y)
  }, 0)
  return {
    name: branch.connectionName,
    from: branch.startPcbPortId ?? branch.route[0].pcb_port_id ?? branch.route[0],
    to: branch.endPcbPortId ?? branch.route.at(-1)?.pcb_port_id ?? branch.route.at(-1),
    lengthMm,
  }
}

type Capture = (filename: string, input: unknown) => void

export function observeLengthMatching(saveCapture: Capture) {
  const prototype = AutoroutingPipelineSolver9_PreloadedTraceGraph.prototype
  const step = prototype._step
  const captured = new WeakSet<object>()
  prototype._step = function () {
    const result = step.call(this)
    const stage = this.lengthMatchingPostProcessingSolver
    if (!stage) return result
    if (!captured.has(stage)) {
      captured.add(stage)
      const [input] = stage.getConstructorParams()
      saveCapture("length-postprocessing-input", input)
      const connections = input.connections ?? []
      const branched = connections.filter((connection) => connection.pointsToConnect.length > 2)
      for (const connection of branched) {
        const branches = input.hdRoutes.filter(
          (route) => (route.rootConnectionName ?? route.connectionName) === connection.name,
        )
        console.log("BRANCHED_CONNECTION", JSON.stringify({
          connection: connection.name,
          ports: connection.pointsToConnect,
          path: connection.path,
          branches: branches.map(measureBranch),
          buses: input.buses?.filter((bus) => bus.connectionNames.includes(connection.name)),
        }))
      }
    }
    // These child solvers have no event. Reading them leaves the active search untouched.
    const matcher = Reflect.get(stage, "lengthMatchingSolver") ?? Reflect.get(stage, "routedBusMatcher")?.solver
    if (matcher && !captured.has(matcher)) {
      captured.add(matcher)
      saveCapture("length-matcher-input", matcher.getConstructorParams())
      console.log("MATCHER", matcher.getSolverName())
    }
    if (stage.failed && matcher) {
      const pair = Reflect.get(matcher, "activePair")
      console.log("MATCH_FAILURE", JSON.stringify({
        error: stage.error,
        iterations: matcher.iterations,
        connection: pair?.shorterConnectionName,
        reference: pair?.longerConnectionName,
        requiredMm: pair?.targetAddedLength,
        remainingMm: pair?.remainingAddedLength,
        candidates: pair?.candidates.length,
        partialAttempts: pair?.partialAttempts.length,
        fullAttempts: pair?.fullAttempts.length,
      }))
    }
    return result
  }
}
