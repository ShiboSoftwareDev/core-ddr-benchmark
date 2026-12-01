from pathlib import Path
d=Path("lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph")
def sub(file,old,new):
 p=d/file
 s=p.read_text()
 assert s.count(old)==1,(file,old)
 p.write_text(s.replace(old,new))
sub("getPreloadedTracePrimitives.ts","  srj: SimpleRouteJson,\n): PreloadedTracePrimitive[]", "  srj: SimpleRouteJson,\n  connMap = getConnectivityMapFromSimpleRouteJson(srj),\n): PreloadedTracePrimitive[]")
sub("getPreloadedTracePrimitives.ts","  const connMap = getConnectivityMapFromSimpleRouteJson(srj)\n","")
sub("PreloadedTraceGraphSolver.ts","    private readonly srj: SimpleRouteJson,","    private readonly srj: SimpleRouteJson,\n    private readonly connMap = getConnectivityMapFromSimpleRouteJson(srj),")
sub("PreloadedTraceGraphSolver.ts","getPreloadedTracePrimitives(srj)","getPreloadedTracePrimitives(srj, this.connMap)")
sub("PreloadedTraceGraphSolver.ts","connMap: getConnectivityMapFromSimpleRouteJson(this.srj)","connMap: this.connMap")
sub("pipeline9TopologySteps.ts","      pipeline.sharedEdgeSegmentsWithNecessaryCrampedPortPoints!,\n      pipeline.srjWithPointPairs!,","      pipeline.sharedEdgeSegmentsWithNecessaryCrampedPortPoints!,\n      pipeline.srjWithPointPairs!,\n      pipeline.connMap,")
