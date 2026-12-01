from pathlib import Path
root=Path("bus-solver/lib")
p=root/"measure-signal-path.ts"
s=p.read_text().replace("function shortestCopperPathLength(",Path("scripts/connect-touching-copper.ts.txt").read_text()+"\nfunction shortestCopperPathLength(")
p.write_text(s.replace("  connectWireCopper(graph, segments)","  if(input.copperLayerDepthsMm) connectOverlappingCopper({input,graph,segments,traces,from,to,connectionName})\n  connectWireCopper(graph, segments)"))
