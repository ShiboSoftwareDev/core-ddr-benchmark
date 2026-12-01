from pathlib import Path
import os,runpy
d=Path("lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph")
if os.environ["GAP_MODE"]=="learned": runpy.run_path("../scripts/replan-local-occupied-ports.py")
if os.environ["GAP_MODE"]=="dedup":
 p=d/"getPreloadedClearanceGapPorts.ts"
 s=p.read_text().replace("    const port: SegmentPortPoint = {","""    const x = segment.start.x + dx * fraction
    const y = segment.start.y + dy * fraction
    if (layerPorts.some(port => Math.hypot(port.x - x, port.y - y) <= PRELOADED_TRACE_TOLERANCE)) continue
    const port: SegmentPortPoint = {""")
 p.write_text(s)
else:
 p=d/"findConflictingGaps.ts";s=p.read_text().replace("clearanceGapsByPortId.size < 2","clearanceGapsByPortId.size === 0")
 mark="  const visitedPortIds = new Set<PortPointId>()"
 s=s.replace(mark,mark+"""
  // Ordinary crossings have their assigned board position. A generated gap
  // may only coexist if some part of its interval clears that crossing.
  for (const {portPoints} of nodesWithPortPoints) {
    for (const point of portPoints) {
      const id = point.portPointId
      if (!id || clearanceGapsByPortId.has(id) || visitedPortIds.has(id)) continue
      visitedPortIds.add(id)
      const name = point.rootConnectionName ?? point.connectionName
      keptCrossings.insert({gap:{start:point,end:point,z:point.z},netId:connMap.getNetConnectedToId(name) ?? name},point.x,point.y,point.x,point.y)
    }
  }
""")
 p.write_text(s)
 p=d/"AutoroutingPipelineSolver9_PreloadedTraceGraph.ts";p.write_text(p.read_text().replace("clearanceGapsByPortId.size < 2","clearanceGapsByPortId.size === 0"))
