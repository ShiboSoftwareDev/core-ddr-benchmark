from pathlib import Path
p=Path("lib/components/primitive-components/Group/Group.ts")
s=p.read_text()
old='localAutorouterStrategy.name === "tscircuit" &&\n          !routingPhasePlan.fanoutRegionPcbGroupId'
new='(localAutorouterStrategy.name === "tscircuit" ||\n            transformedSimpleRouteJson?.connections.length === 0) &&\n          !routingPhasePlan.fanoutRegionPcbGroupId'
assert s.count(old)==1
p.write_text(s.replace(old,new))
