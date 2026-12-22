# Full-board OrangeCrab routing experiment

This opt-in runner routes [OrangeCrab r0.2.1](../../full-boards/orangecrab) from the TSX placement and netlist. Core delegates its local routing stages to a custom platform adapter. Importing the fixture by itself still uses the normal routers. The experiment is separate from the ten DDR benchmarks.

![Full board with the memory interface highlighted](snapshots/board.png)

[Inspect the DDR traces by layer](snapshots/layers.png)

## Reproduce

Use sibling checkouts with their dependencies installed. These revisions reproduce the circuit JSON used for the snapshots.

| Directory | Revision |
|---|---|
| `core-ddr-benchmark` | This branch, including the fixture from [#50](https://github.com/ShiboSoftwareDev/core-ddr-benchmark/pull/50) |
| `core` | [c2788e1](https://github.com/tscircuit/core/commit/c2788e113cfd1650e4cd53f0ec72d7d57a7f6f7b) |
| `bus-lanes-solver` | [90426bb](https://github.com/tscircuit/bus-lanes-solver/commit/90426bb1b29d0fe6cc04749265aac413ac85a2a1) |
| `fanout-solver` | [01a091c](https://github.com/tscircuit/fanout-solver/commit/01a091cfbfe15d821f9404f9558edd7d88ba62b2) |

The runner imports Core and Bus Lanes from source. Both checkouts resolve `@tscircuit/fanout-solver` to the same revision of Fanout main. The platform adapter routes the ground phases itself. No Fanout PR is required. For a disposable checkout, use Bun's local links or symlinks for those two dependencies. We used Core's `node_modules` for the benchmark's peer dependencies, including React 19.3.1, props 0.0.755 and checks 0.0.286. Core resolved capacity-autorouter 0.0.1187.

Tested on Linux with Bun 1.4.3, GCC 14 (C++20), GNU timeout and Python with Shapely 2.2. From this directory, choose an unused output directory for every run.

```sh
bash run.sh ../../results/orangecrab
../../node_modules/.bin/tsc -p tsconfig.json
```

The script builds the grid executable, runs all six focused tests, allows up to 300 seconds for the Core render, then checks the exported board. Run `bash verify.sh ../../results/orangecrab` to repeat the checks without routing. The runner reads no previous routes. The three native checks use the `.check.ts` suffix so a normal `bun test` in a fresh checkout works without a C++ compiler.

## How it works

1. [Collect the connections](routing-input.ts) for all phases before Core adds any copper. Group terminals by connectivity and retain the phase that requested each trace.
2. [Reserve drill access](plan-board.ts) for pads with few legal exits. Bus Lanes routes the three differential pairs. If a pair blocks a necessary exit, reserve that site and replan the pairs.
3. [Route the board](negotiated-grid.cpp) using a shared grid. A contested cell becomes more expensive on subsequent passes. Only nets with conflicts or missed connections are retried. Timed paths use a single carrier layer between two vias.
4. [Return the routes](decode-routes.ts) through Core's phase callbacks. A change in the requested connection set fails the run.
5. Verify the original pad groups, physical copper connectivity, drill and edge clearances, pour exclusions, and milled half-holes. Check DDR widths, turns, lengths and pair coupling on the exported traces.

## Limits

This is a prototype for fresh boards with a convex outline, through vias and one dedicated plane. Timed connections need two surface terminals on the same face. The grid has finite search and memory budgets. Unsupported requests or incomplete results fail the run.

The original 50.80 × 22.86 mm placement is preserved. Inner1 carries ground. The experiment uses inner3 and inner4 for 28 of 49 timed paths, where the manufactured design reserves copper for power and ground. The checks measure planar length and uncoupled distance. Impedance, return paths, package delay and fabrication sign-off remain outside this experiment.
