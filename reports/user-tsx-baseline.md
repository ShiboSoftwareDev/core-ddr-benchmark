# User-TSX workflow correction

Each board renders once using public TSX. Bus Lanes calls the Fanout solver to
coordinate its escapes; a remaining autorouter phase handles other signals and
branches. Geometry, connectivity, source rules and the 120-second budget are
unchanged. No prior copper, reference-length targets or best-attempt selection
is supplied.

The initial user-TSX revision forced separate fanout stages and used termination
pad selectors for multi-terminal differential pairs. That stopped every board
before interconnect routing. The corrected TSX leaves native fanout coordination
with Bus Lanes and explicitly names each timed source-to-memory path, retaining
the complete electrical net for branch routing.

| Board | Initial connected | Corrected connected | Latest finding |
| --- | ---: | ---: | --- |
| h3 | 0/53 | 0/53 | 120-second routing budget |
| a64 | 0/77 | 0/77 | Negotiated lane search exhausted |
| stmp157 | 0/74 | 0/74 | 120-second routing budget |
| orangecrab | 0/50 | 50/50 | Complete; zero physical findings; 5/10 timing checks met on published Core |
| a13 | 0/96 | 0/96 | 120-second routing budget |
| h616 | 0/53 | 0/53 | Final self-clearance rejection |
| butterstick | 0/55 | 0/55 | Negotiated lane search exhausted |
| glider | 0/49 | 0/49 | 120-second routing budget |
| imx6 | 0/53 | 0/53 | Branched timing path still lacks explicit endpoints |
| icepi | 0/50 | 0/50 | 120-second routing budget |

Unmodified Core main `b0b20814972832ddbc527a672222226bdcce985c`, Bun 1.4.3,
checks 0.0.285. Source comparison uses unmodified Bus main `14a0caa` (0.0.72);
it is not a claim about that version being bundled in published Core.

OrangeCrab was also independently rendered with the actual published Core
0.0.2506 bundle (SHA-256
`7a0f2e6d95b3f95a2ba0517bfa971b68117d1fa9f6a5f160b236c74ad2f033af`):
50/50 connected, zero physical findings, zero geometry discrepancies, 17.75 seconds.
The source run took 15.18 seconds. These are single-run observations, not a
speedup or memory claim.

Published Core passes 5/10 timing checks. Three strict 1 mm matching groups
miss their limit by at most 0.000000011 mm, and two additional DQ/DM-to-DQS
checks have larger misses. With unmodified Bus main 0.0.72, all three 1 mm
groups pass and 8/10 timing checks pass. These source-only timing gains are not
attributed to the published package. Neither is a full DDR timing pass.

A separate default-peer control using Flatten 1.7.1 also connects 50/50 with
zero physical findings and the same five timing misses. No assessment, geometry,
source-rule or timeout changes were used to obtain these results.

The other nine boards remain incomplete. Empty copper is never a physical or
timing pass. The older two-configuration benchmark retained 383/610 signals and
five completed boards; it used reference-derived routing goals and selected
between attempts, so it is not a comparable code baseline for this workflow.

Validation: 41 benchmark tests and TypeScript pass. Core contains a real-board
visual reproduction and a stacked integration using the corrected benchmark.
