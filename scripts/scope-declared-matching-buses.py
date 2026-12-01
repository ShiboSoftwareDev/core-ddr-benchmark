from pathlib import Path
p=Path("lib/utils/autorouting/getBusesForSimpleRouteJson.ts")
s=p.read_text()
old="""        return getBusSrjConnectionNamesOrThrow({
          srjConnections,
          bus,
          sourceTraceId,
          traceNameOrPortSelector,
          busSourceTraces,
        })"""
new="""        return getBusSrjConnectionNamesOrThrow({
          srjConnections: bus._parsedProps.routingPhaseIndex === undefined
            ? srjConnections
            : globalSrjConnections,
          bus,
          sourceTraceId,
          traceNameOrPortSelector,
          busSourceTraces,
        })"""
assert s.count(old)==1
p.write_text(s.replace(old,new))
