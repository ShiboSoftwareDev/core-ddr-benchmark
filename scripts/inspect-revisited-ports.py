from pathlib import Path
import os
p=Path("lib/solvers/PortPointPathingSolver/tinyhypergraph/serializePreloadedTraceAssignments.ts")
s=p.read_text()
old="""    for (const segment of segments) {
      const currentRun = contiguousRuns.at(-1)
      if (
        !currentRun ||
        currentRun.at(-1)!.to.port.portId !== segment.from.port.portId ||
        currentRun[0]!.isFixed !== segment.isFixed
      ) {
        contiguousRuns.push([segment])
      } else {
        currentRun.push(segment)
      }
    }"""
new="""    const visitedPorts = new Set<SerializedPort["portId"]>()
    for (const segment of segments) {
      const currentRun = contiguousRuns.at(-1)
      const from = segment.from.port.portId
      const to = segment.to.port.portId
      if (
        !currentRun ||
        currentRun.at(-1)!.to.port.portId !== from ||
        currentRun[0]!.isFixed !== segment.isFixed ||
        (visitedPorts.has(to) && to !== currentRun[0]!.from.port.portId) ||
        (currentRun.length > 0 && currentRun[0]!.from.port.portId === from)
      ) {
        contiguousRuns.push([segment])
        visitedPorts.clear()
        visitedPorts.add(from)
      } else {
        currentRun.push(segment)
      }
      visitedPorts.add(to)
    }"""
assert s.count(old)==1
if os.environ["MODE"]=="simple-runs": p.write_text(s.replace(old,new))
for relative in ["section-solver/index.ts","compat/convertToSerializedHyperGraph.ts"]:
    p=Path("node_modules/tiny-hypergraph/lib") / relative
    s=p.read_text()
    key='throw new Error(\n'
    pos=s.index('is not a single ordered path from')
    anchor=s.rfind(key,0,pos)
    if relative.startswith("section"):
        expr='JSON.stringify({routeId,startPortId,endPortId,routeSegments,routeSegmentRegionIds,meta:problem.routeMetadata?.[routeId]})'
    else:
        expr='JSON.stringify({routeId,startPortId,endPortId,routeSegments,meta:solver.problem.routeMetadata?.[routeId]})'
    p.write_text(s[:anchor]+"console.log('REVISITED_PORTS',"+expr+");\n    "+s[anchor:])
