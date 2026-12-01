from pathlib import Path
root=Path("lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph")
reserve=root/"reservePreloadedCopperPorts.ts"
s=reserve.read_text().replace("import { createPreloadedCopperLookup }","import { createPreloadedCopperIndex, createPreloadedCopperLookup }")
s=s.replace("  viaDiameter,\n}: {","  viaDiameter,\n  protectVias,\n}: {").replace("  viaDiameter: number\n}","  viaDiameter: number\n  protectVias?: \"shared\" | \"all\"\n}")
s=s.replace("if (!srj.traces?.some((trace) => trace.isFixed)) return","if (!srj.traces?.length || (!protectVias && !srj.traces.some((trace) => trace.isFixed))) return")
before="  for (const port of graph.ports) {"
s=s.replace(before,"""  const viaIndex = protectVias && createPreloadedCopperIndex({ srj, connMap, viaDiameter })
  const margin = traceWidth / 2 + (srj.minTraceToPadEdgeClearance ?? srj.defaultObstacleMargin ?? 0)
  const endpointTraces = new Map<string, Set<string>>()
  const coordinate = (p: { x: number; y: number }) => p.x.toFixed(6) + "," + p.y.toFixed(6)
  if (protectVias === "shared") {
    for (const trace of srj.traces) {
      for (const p of [trace.route[0], trace.route.at(-1)]) {
        if (!p) continue
        const key = coordinate(p)
        const traces = endpointTraces.get(key) ?? new Set<string>()
        traces.add(trace.pcb_trace_id)
        endpointTraces.set(key, traces)
      }
    }
  }
"""+before)
before="    for (const route of getBlockers(port.d)) {"
s=s.replace(before,"""    const { x, y, z } = port.d
    if (viaIndex) {
      for (const via of viaIndex.search(x-margin,y-margin,x+margin,y+margin)) {
        if (via.kind !== "via" || z < via.minZ || z > via.maxZ) continue
        if (protectVias === "shared" && (endpointTraces.get(coordinate(via.start))?.size ?? 0) < 2) continue
        if (Math.hypot(x - via.start.x, y - via.start.y) < via.radius + margin - 1e-8)
          fixedNetIds.add(via.route.rootConnectionName ?? via.route.connectionName)
      }
    }
"""+before)
reserve.write_text(s)
q=root/"getPipeline9PortPointPathingInput.ts"
s=q.read_text().replace("    traceWidth: pipeline.minTraceWidth,","    traceWidth: pipeline.minTraceWidth,\n    protectVias: pipeline.protectVias,");q.write_text(s)
q=root/"AutoroutingPipelineSolver9_PreloadedTraceGraph.ts";s=q.read_text().replace("  private hasRefinedFixedWireViaSites = false","  protectVias?: \"shared\" | \"all\"\n  private hasRefinedFixedWireViaSites = false")
mark="      } else if (this.activeSubSolver.failed) {\n        this.error"
replacement="""      } else if (this.activeSubSolver.failed) {
        if (pipelineStepDef.solverName === "highDensityRouteSolver" && this.protectVias !== "all" &&
          this.srj.traces?.some(t => t.route.some(p => p.route_type === "via"))) {
          this.protectVias = this.protectVias ? "all" : "shared"
          this.portPointPathingSolver = undefined
          this.highDensityRouteSolver = undefined
          this.activeSubSolver = null
          this.currentPipelineStepIndex = this.pipelineDef.findIndex(step => step.solverName === "portPointPathingSolver")
          return
        }
        this.error"""
assert mark in s
q.write_text(s.replace(mark,replacement))
