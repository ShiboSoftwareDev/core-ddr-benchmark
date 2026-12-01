from pathlib import Path
p=Path("lib/solvers/RouteStitchingSolver/MultipleHighDensityRouteStitchSolver3.ts")
s=p.read_text().replace("    const canonicalHdRoutes = ",'''    const suspectName=params.connections.find(c=>c.name.includes('source_net_227_mst2_0')&&c.name.includes('0]'))?.name
    if(suspectName) {
      const selected=params.connections.find(c=>c.name===suspectName)
      console.log("STITCH_CONSTRUCTOR_INPUT",JSON.stringify({selected,flags:{same:this.preferSameLayerTerminalEndpoints,tag:this.preserveTerminalPcbPortIds},count:params.hdRoutes.filter(r=>r.connectionName===suspectName).length}))
      globalThis.actualStitchParams={...params,connections:[selected],hdRoutes:params.hdRoutes.filter(r=>r.connectionName===suspectName),otherHdRoutes:undefined,allowedLayerTransitionPointKeys:[...(params.allowedLayerTransitionPointKeys??[])]}
    }
    const canonicalHdRoutes = ''').replace("    this.MAX_ITERATIONS = 100e3",'''    if(suspectName){
      for(const u of this.unsolvedRoutes.filter(r=>r.connectionName===suspectName))console.log("STITCH_CONSTRUCTOR_DECISION",JSON.stringify({start:u.start,end:u.end,regions:u.hdRoutes.map(r=>r.regionId)}))
    }
    this.MAX_ITERATIONS = 100e3''')
p.write_text(s)
