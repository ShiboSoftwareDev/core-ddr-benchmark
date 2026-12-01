from pathlib import Path
import os,runpy
p=Path("lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/reservePreloadedCopperPorts.ts")
if os.environ["COPPER_COST"]=="learned":
    runpy.run_path("../scripts/replan-local-occupied-ports.py")
    s=p.read_text().replace("      if (!route.isFixed && !includeMovableCopper) continue", """      if (!route.isFixed) {
        if (includeMovableCopper) port.d.cramped = true
        continue
      }""")
else:
    s=p.read_text().replace("  if (!srj.traces?.some((trace) => trace.isFixed)) return","  if (!srj.traces?.length) return").replace("      if (!route.isFixed) continue","""      if (!route.isFixed) {
        port.d.cramped = true
        continue
      }""")
p.write_text(s)
