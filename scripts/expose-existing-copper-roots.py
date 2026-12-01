from pathlib import Path
p=Path("lib/copper-pour-connectivity/get-copper-pour-connectivity.ts")
s=p.read_text()
mark="  return {\n    getIsolatedPours()"
assert mark in s
s=s.replace(mark,"""  const physicalRoots = new Map<string, number>()
  for (const [i, conductor] of conductors.entries()) {
    for (const id of conductor.portIds ?? []) physicalRoots.set(id,find(i))
    if (conductor.pour) physicalRoots.set(conductor.pour.pcb_copper_pour_id,find(i))
  }
  return {
    physicalRoots,
    getIsolatedPours()""");p.write_text(s)
