from pathlib import Path
import os
mode=os.environ["MODE"]
if mode=="before-later-supplies": exit()
d=Path("lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph")
p=d/"reservePreloadedCopperPorts.ts"
s=p.read_text().replace("import { createPreloadedCopperLookup }", "import { createPreloadedCopperIndex, createPreloadedCopperLookup }").replace("if (!srj.traces?.some((trace) => trace.isFixed)) return","if (!srj.traces?.length) return")
mark="  for (const port of graph.ports) {"
ins="""  const index = createPreloadedCopperIndex({srj,connMap,viaDiameter})
  const margin = traceWidth/2 + (srj.minTraceToPadEdgeClearance ?? srj.defaultObstacleMargin ?? 0)
  const endpoints = new Map<string, Set<string>>()
  const siteKey = (p: {x: number; y: number}) => p.x.toFixed(6)+","+p.y.toFixed(6)
  for (const trace of srj.traces){
    for (const p of [trace.route[0],trace.route.at(-1)]) {
      if(!p)continue
      const k=siteKey(p)
      const owners=endpoints.get(k)??new Set<string>()
      owners.add(trace.pcb_trace_id)
      endpoints.set(k,owners)
    }
  }
"""
s=s.replace(mark,ins+mark)
mark="    for (const route of getBlockers(port.d)) {"
ins="""    const {x,y,z}=port.d
    for (const primitive of index?.search(x-margin,y-margin,x+margin,y+margin)??[]) {
      if (primitive.kind!=="via" || z<primitive.minZ || z>primitive.maxZ)continue
      if (Math.hypot(x-primitive.start.x,y-primitive.start.y)>=primitive.radius+margin-1e-8)continue
      SHARED
      fixedNetIds.add(primitive.route.rootConnectionName??primitive.route.connectionName)
    }
"""
s=s.replace(mark,ins.replace("SHARED",'if ((endpoints.get(siteKey(primitive.start))?.size??0)<2) continue' if mode=="shared-via" else "")+mark)
p.write_text(s)
