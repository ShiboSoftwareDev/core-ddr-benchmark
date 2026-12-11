# User-style DDR circuits

These ten files use public Core TSX: native parts at their original positions,
named traces, complete branching nets, buses and differential pairs.

The `BUSES` phase uses `bus_lanes`. It calls the Fanout solver to generate and
coordinate local escapes before routing and matching the interconnect. The
`REMAINING` phase uses `auto_local` for other signals and termination branches.
No separate fanout phase freezes the via sites before bus routing.

A differential pair names an explicit source-to-memory trace. Its full electrical
net still contains every passive and receiver; the solvers choose where to attach
branches. For clocks with series resistors, the named memory-side path starts at
the resistor output on that net. Controller-side copper remains a separate net.

Geometry, connectivity, source widths, via rules and clearances are unchanged.
Each board renders once, with the original 120-second budget. There is no saved
copper, routing-strategy selection, synthesized minimum length, chosen tap
attachment or best-of-two retry. The only runtime fixture helper decodes native
footprint geometry.

Authored numeric bounds are declared when a public property has the same meaning.
`constraint-coverage.json` identifies mean, reference, series and delay relationships
that remain independently assessed. Original achieved lengths are comparisons,
not router targets. Missing routes never count as timing or physical passes.
OrangeCrab declares its physical-byte and clock-reference bounds directly, plus
0.089 mm pair gaps and a 7.5 mm uncoupled-length target. The original timing
assessment stays unchanged. Coupling is not a separately verified whole-board
metric in this evaluator; its PR includes a separate final-copper measurement.

```sh
bun scripts/run.ts --core ../core --out /tmp/user-ddr-results
```

Progress recording reads the existing database without triggering another render.
The input fingerprint includes every user TSX file. `--geometry-only` is an
explicit placement diagnostic; normal runs do not try an alternative circuit.

See `reports/user-tsx-baseline.md` for the initial failed setup and the verified
results after correcting its fanout ownership and clock-path declarations.
