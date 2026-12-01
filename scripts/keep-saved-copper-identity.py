from pathlib import Path
p=Path("lib/solvers/PortPointPathingSolver/tinyhypergraph/TinyHypergraphPortPointPathingSolver.ts")
s=p.read_text()
old="""    const rootConnectionName = routeMetadata
      ? (this.rootConnectionNameByConnectionId.get(
          routeMetadata.connectionId,
        ) ?? routeMetadata.mutuallyConnectedNetworkId)
      : undefined"""
new="""    const rootConnectionName = routeMetadata &&
      (hasPreloadedTraceSectionMetadata(routeMetadata)
        ? routeMetadata.preloadedTraceSection.traceId
        : (this.rootConnectionNameByConnectionId.get(routeMetadata.connectionId) ??
          routeMetadata.mutuallyConnectedNetworkId))"""
assert old in s
assert s.count("__rootConnectionNames: [routeMetadata.mutuallyConnectedNetworkId]")==1
p.write_text(s.replace(old,new).replace("__rootConnectionNames: [routeMetadata.mutuallyConnectedNetworkId]","__rootConnectionNames: [section.traceId]"))
