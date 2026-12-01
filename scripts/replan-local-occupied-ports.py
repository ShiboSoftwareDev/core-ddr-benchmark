from pathlib import Path
d = Path("lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph")

p = d / "Pipeline9HighDensitySolver.ts"
s = p.read_text().replace("  activeNode: NodeWithPortPoints | null = null", "  failedRegion?: NodeWithPortPoints\n  activeNode: NodeWithPortPoints | null = null")
s = s.replace("        this.error = regionalError", "        this.failedRegion = this.activeFallbackSolver.params.nodeWithPortPoints\n        this.error = regionalError")
p.write_text(s)
p = d / "reservePreloadedCopperPorts.ts"
s = p.read_text().replace("  viaDiameter,\n}: {", "  viaDiameter,\n  isInFailedRegion,\n}: {")
s = s.replace("  viaDiameter: number\n}", "  viaDiameter: number\n  isInFailedRegion?: (point: { x: number; y: number; z: number }) => boolean\n}")
s = s.replace("  if (!srj.traces?.some((trace) => trace.isFixed)) return", "  if (!isInFailedRegion && !srj.traces?.some((trace) => trace.isFixed)) return")
s = s.replace("    const fixedNetIds", "    const includeMovableCopper = isInFailedRegion?.(port.d)\n    const fixedNetIds")
s = s.replace("      if (!route.isFixed) continue", "      if (!route.isFixed && !includeMovableCopper) continue")
p.write_text(s)
p = d / "getPipeline9PortPointPathingInput.ts"
s = p.read_text().replace("    traceWidth: pipeline.minTraceWidth,", "    isInFailedRegion: pipeline.failedRegions.length ? point => pipeline.isInFailedRegion(point) : undefined,\n    traceWidth: pipeline.minTraceWidth,")
p.write_text(s)
p = d / "AutoroutingPipelineSolver9_PreloadedTraceGraph.ts"
s = p.read_text().replace("  private hasRefinedFixedWireViaSites = false", """  readonly failedRegions: NodeWithPortPoints[] = []

  isInFailedRegion(point: { x: number; y: number; z: number }) {
    return this.failedRegions.some(region =>
      Math.abs(point.x - region.center.x) <= region.width / 2 + 1e-6 &&
      Math.abs(point.y - region.center.y) <= region.height / 2 + 1e-6,
    )
  }

  private hasRefinedFixedWireViaSites = false""")
pos = "      } else if (this.activeSubSolver.failed) {\n"
assert pos in s
s = s.replace(pos, pos + """        const region = this.highDensityRouteSolver?.failedRegion
        if (pipelineStepDef.solverName === "highDensityRouteSolver" && region &&
          !this.failedRegions.some(previous => previous.capacityMeshNodeId === region.capacityMeshNodeId) &&
          this.srj.traces?.some(trace => !trace.isFixed)) {
          this.failedRegions.push(region)
          console.log("REPLAN_FAILED_GEOMETRY", region.capacityMeshNodeId, region.center, region.width, region.height)
          this.portPointPathingSolver = undefined
          this.highDensityRouteSolver = undefined
          this.activeSubSolver = null
          this.currentPipelineStepIndex = this.pipelineDef.findIndex(step => step.solverName === "portPointPathingSolver")
          return
        }
""")
p.write_text(s)
