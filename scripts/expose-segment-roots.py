from pathlib import Path
p=Path("lib/copper-pour-connectivity/get-copper-pour-connectivity.ts")
s=p.read_text()
s=s.replace("  isTerminal?: boolean","  copperId?: string\n  isTerminal?: boolean").replace("            copper.outer_diameter,","            copper.outer_diameter,").replace("          polygon: getViaPolygon(","          copperId: copper.pcb_via_id,\n          polygon: getViaPolygon(")
mark="  return {\n    getIsolatedPours()"
assert mark in s
s=s.replace(mark,"""  const physicalRoots = new Map<string, number>()
  for (const [i, conductor] of conductors.entries()) {
    for (const id of conductor.portIds ?? []) physicalRoots.set(id,find(i))
    if(conductor.copperId) physicalRoots.set(conductor.copperId,find(i))
    if (conductor.pour) physicalRoots.set(conductor.pour.pcb_copper_pour_id,find(i))
  }
  return {
    physicalRoots,
    getIsolatedPours()""");p.write_text(s)

s=p.read_text().replace("  const components = new Map(", """  for (const port of circuitJson) {
    if (port.type === "pcb_port") {
      const owner = netForId(port.pcb_port_id)
      if (owner) pouredNets.add(owner)
    }
  }
  const components = new Map(""")
p.write_text(s)

p=Path("lib/copper-pour-connectivity/create-copper-polygon-contact-tester.ts")
s=p.read_text().replace("  type Segment,", "  Segment,")
s=s.replace("        if (edge.distanceTo(candidate.shape)[0] <= tolerance) return true", """        const other = candidate.shape
        const a = edge instanceof Segment && edge.start.equalTo(edge.end) ? edge.start : edge
        const b = other instanceof Segment && other.start.equalTo(other.end) ? other.start : other
        if (a.distanceTo(b)[0] <= tolerance) return true""")
p.write_text(s)

p=Path("lib/copper-pour-connectivity/get-copper-pour-connectivity.ts")
s=p.read_text()
assert s.count("            polygon: getTraceSegmentPolygon(")==1
p.write_text(s.replace("            polygon: getTraceSegmentPolygon(","            copperId: copper.pcb_trace_id + '-segment-' + i,\n            polygon: getTraceSegmentPolygon("))
