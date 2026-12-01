from pathlib import Path
d=Path("lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph")
p=d/"reservePreloadedCopperPorts.ts"
s=p.read_text().replace("  viaDiameter,\n}: {","  viaDiameter,\n  includeMovableCopper,\n}: {")
s=s.replace("  viaDiameter: number\n}","  viaDiameter: number\n  includeMovableCopper?: boolean\n}")
s=s.replace("  if (!srj.traces?.some((trace) => trace.isFixed)) return","  if (!includeMovableCopper && !srj.traces?.some((trace) => trace.isFixed)) return")
s=s.replace("      if (!route.isFixed) continue","      if (!includeMovableCopper && !route.isFixed) continue")
p.write_text(s)
p=d/"getPipeline9PortPointPathingInput.ts";s=p.read_text().replace("    traceWidth: pipeline.minTraceWidth,","    traceWidth: pipeline.minTraceWidth,\n    includeMovableCopper: pipeline.keepOccupiedPortsClear,");p.write_text(s)
p=d/"AutoroutingPipelineSolver9_PreloadedTraceGraph.ts";s=p.read_text().replace("  private hasRefinedFixedWireViaSites = false","  keepOccupiedPortsClear = false\n  private hasRefinedFixedWireViaSites = false")
pos="      } else if (this.activeSubSolver.failed) {\n"
assert pos in s
s=s.replace(pos,pos+"""        if (pipelineStepDef.solverName === "highDensityRouteSolver" && !this.keepOccupiedPortsClear && this.srj.traces?.some(trace => !trace.isFixed)) {
          this.keepOccupiedPortsClear = true
          this.portPointPathingSolver = undefined
          this.highDensityRouteSolver = undefined
          this.activeSubSolver = null
          this.currentPipelineStepIndex = this.pipelineDef.findIndex(step => step.solverName === "portPointPathingSolver")
          return
        }
""");p.write_text(s)
