# User-TSX baseline

All ten circuits use the same one-render flow: public `fanout` groups, one
`bus_lanes` phase, then the remaining autorouter. The 120-second deadline,
13 original geometry/rule files and independent physical/timing checks are
unchanged. All 610 logical net terminal groups and all emitted pad positions
were checked against the native sources.

Core 0.0.2505 stops during input preparation on every board:

| Board | Connected | First finding |
| --- | ---: | --- |
| H3 | 0/53 | Branched differential-pair path mapping |
| A64 | 0/77 | Branched/shared differential-pair path mapping |
| STM32MP157 | 0/74 | Branched/shared differential-pair path mapping |
| OrangeCrab | 0/50 | Overlapping bus membership in fanout preparation |
| A13 | 0/96 | Byte group overlaps an individual authored length window |
| H616 | 0/53 | Branched differential-pair path mapping |
| ButterStick | 0/55 | Shared differential-pair path mapping |
| Glider | 0/49 | Branched differential-pair path mapping |
| i.MX6 | 0/53 | Overlapping bus membership in fanout preparation |
| iCEPi | 0/50 | Overlapping bus membership in fanout preparation |

These are preparation failures, not search timeouts. No routing solver starts.
Empty copper does not count as a physical, skew or coupling pass.

The earlier two-configuration runner retained 383/610 signals and five complete
boards on this stack. That configuration used benchmark-derived routing goals
and chose between untuned and matched attempts. Its results are historical
measurements, not a comparable code baseline for this new workflow.

Overlapping timing groups are legitimate: a byte may have a skew constraint
while an individual member also has a length window. Core currently passes
these to a physical fanout allocator requiring disjoint groups. Separately,
a multi-terminal pair needs unambiguous source-to-receiver timing endpoints;
the benchmark must not force the passive branch attachment to supply them.

Constraint coverage lists relationships not yet represented by equivalent
public properties. They remain independently assessed. Existing reference
copper is never supplied to routing, and reference lengths never become
synthetic minimum targets.

Validation: 41 benchmark tests and TypeScript pass. The same ten preparation
failures were reproduced with the published Core bundle and a source checkout.
