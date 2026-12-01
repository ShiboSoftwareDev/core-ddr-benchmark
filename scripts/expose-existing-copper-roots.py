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
