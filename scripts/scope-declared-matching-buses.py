from pathlib import Path
root=Path("lib")
def sub(path,old,new):
 p=root/path;s=p.read_text();assert s.count(old)==1,(path,old);p.write_text(s.replace(old,new))
sub("utils/autorouting/SimpleRouteJson.ts","export type SimpleRouteBus = {","export type SimpleRouteBus = {\n  routingPhaseIndex?: number")
sub("utils/autorouting/getBusesForSimpleRouteJson.ts","      busId: bus.name,","      busId: bus.name,\n      ...(bus._parsedProps.routingPhaseIndex !== undefined && {\n        routingPhaseIndex: bus._parsedProps.routingPhaseIndex,\n      }),")
sub("components/primitive-components/Group/Group_phasedAutoroutingUtils.ts","  const buses = (simpleRouteJson.buses ?? [])\n    .map", "  const buses = (simpleRouteJson.buses ?? [])\n    .filter(bus => bus.routingPhaseIndex === undefined || bus.routingPhaseIndex === phasePlan.routingPhaseIndex)\n    .map")
