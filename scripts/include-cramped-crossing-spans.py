from pathlib import Path
import os
d=Path("lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph")
p=d/"PreloadedTraceGraphSolver.ts";s=p.read_text()
old="""    for (const segment of this.sharedEdgeSegments) {
      for (const z of segment.availableZ) {
        for (const gap of getPreloadedClearanceGapPorts({"""
new="""    const minSpacing = this.srj.minTraceWidth + (this.srj.minTraceToPadEdgeClearance ?? this.srj.defaultObstacleMargin ?? 0)
    for (const segment of this.sharedEdgeSegments) {
      if (Math.hypot(segment.start.x - segment.end.x, segment.start.y - segment.end.y) < minSpacing) {
        for (const port of segment.portPoints) {
          if (!port.cramped || port.availableZ.length !== 1 || port._preloadedTracePortAssignments?.length) continue
          const z = port.availableZ[0]!
          this.clearanceGapsByPortId.set(`${port.segmentPortPointId}::${z}`, {port, z, start: segment.start, end: segment.end})
        }
      }
      for (const z of segment.availableZ) {
        for (const gap of getPreloadedClearanceGapPorts({"""
assert s.count(old)==1
p.write_text(s.replace(old,new))
p=d/"findConflictingGaps.ts";s=p.read_text()
if os.environ["MODE"]=="reverse-order":
 s=s.replace("for (const { portPoints } of nodesWithPortPoints)","for (const { portPoints } of [...nodesWithPortPoints].reverse())").replace("for (const portPoint of portPoints)","for (const portPoint of [...portPoints].reverse())")
p.write_text(s.replace("  return conflictingGaps.gaps","  console.log('IMPOSSIBLE_SPANS',conflictingGaps.gaps.length,JSON.stringify(conflictingGaps.gaps.slice(0,5)))\n  return conflictingGaps.gaps"))
