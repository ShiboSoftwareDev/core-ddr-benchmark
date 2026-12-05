# User-style DDR circuits

These ten TSX files declare the circuit once through public Core APIs:

1. Native components in `fanout` groups using the ordinary fanout autorouter.
2. Declared buses in one `BUSES` phase using `bus_lanes`.
3. Unassigned remaining nets using `auto_local`.

Each file lists its actual net terminals and component placement. Point-to-point
wires use named traces; genuinely branching connections retain ordinary nets. The only
runtime helper decodes the immutable imported footprint geometry. Files are
frozen for the run; there is no routing-strategy selection, reference-copper
input, synthesized minimum length, saved fanout, chosen branch attachment,
strict-bound epsilon adjustment, or configuration-changing retry.

Authored numeric constraints are declared directly when a public property has
the same meaning. `constraint-coverage.json` lists rules that remain independent
assessment checks because there is no exact supported mean/reference/series
representation. It also separates comparisons with original achieved matching
from source-authored routing requirements. Declared physical pairs without an
authored skew limit use Core's ordinary API defaults.

The original source-rule files and physical/connectivity evaluator are unchanged.
An unexpressible or ignored constraint does not become a pass. The evaluator
still measures it on any exported copper. Coupling is not a separately verified
whole-board metric in this evaluator; source warnings are retained.

Run once per board, at the unchanged 120-second budget:

```sh
bun scripts/run.ts --core ../core-orange-timing --out /tmp/user-ddr-results
```

The standard benchmark runner imports each chosen TSX file and calls
`renderUntilSettled()` once. Progress snapshots read the existing database and
never call a getter that can implicitly trigger another render. The input
fingerprint includes every frozen user TSX file. `--geometry-only` remains an
explicit diagnostic setting; normal runs never try an alternative circuit.

Branched differential-pair declarations currently expose an unsupported Core handoff.
A multi-terminal net does not by itself specify the timed source-to-receiver
path. The benchmark retains the full electrical net and records this failure;
it does not choose a termination attachment to make routing succeed.

See `reports/user-tsx-baseline.md` for the verified before/after
comparison and the Core integration blockers exposed by these inputs.
