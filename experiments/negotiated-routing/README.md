# Full-board OrangeCrab routing

## Native Core run

[run-native.ts](run-native.ts) renders the original [50.80 × 22.86 mm board](../../full-boards/orangecrab) with a plain `Circuit`. It records the bus request and reads terminal groups from the emitted circuit for the existing checks. It supplies no routes or platform overrides.

| [Core main at 7e37bce](https://github.com/tscircuit/core/commit/7e37bce1ec36549fb333446c5505e7ae6dd4581f) | [Shared routing plan](https://github.com/tscircuit/core/pull/6352) |
|---|---|
| ![Placement after Fanout stopped](snapshots/native-before.png) | ![Native board with DDR highlighted](snapshots/native-board.png) |
| Fanout reached 44 of 51 bottom ground escapes and committed no traces. | All 152 nets connected. |

[Inspect the native DDR copper by layer](snapshots/native-layers.png)

To repeat the original planar comparison, use sibling checkouts of this repository, [Core](https://github.com/tscircuit/core/commit/35a40b1ec3038c512f4b62e5bda717a86e218e5e) and [Bus Lanes](https://github.com/tscircuit/bus-lanes-solver/commit/332815365602ac409e81242f3789b66372b5e6d8). Install dependencies in each, including Core’s pinned solver builds. Use Bun 1.4.3, GNU timeout, Python with Shapely 2 and a fresh output directory. From this directory run

```sh
mkdir -p ../../results
timeout -k 4s 300s bun --tsconfig-override=../../../core/tsconfig.json run-native.ts ../../results/native
bash verify.sh ../../results/native
```

The check found 152/152 nets connected, 451 vias, zero opens or shorts, 10/10 planar length checks and 3/3 pair limits met. The most exposed conductor had 6.67 mm uncoupled against a 7.5 mm limit. Only inner1 is reserved for ground. The reference board dedicates inner3 and inner4 to supply and ground, where this fixture routes 28 timed paths. These checks cover geometry and connectivity only.

The verifier also writes `return-paths.json`. It projects each timed wire onto the ground fills immediately above and below it. It reports missing adjacent ground, gaps touching a signal via and other gaps separately. The full length of each gap is retained. Distance to the nearest ground via is a geometric measurement only. Check plane continuity, stitching and impedance against the actual stack before fabrication.

### Include via depth

Use [Core #6364](https://github.com/tscircuit/core/pull/6364) at [cca6af9](https://github.com/tscircuit/core/commit/cca6af9d5a6d434ca72d2e89ba3ee381b16eab2a) with its pinned builds. Check out [Bus Lanes #472](https://github.com/tscircuit/bus-lanes-solver/pull/472) at [4883f92](https://github.com/tscircuit/bus-lanes-solver/commit/4883f928140d5afcc3aedca35f274ab8851f1050) alongside Core for the pair check.

Pass a Core fabricator preset after the output directory to measure trace lengths between copper centers, including the part of each via that carries the signal. The runner fails if Core does not emit a stackup.

```sh
timeout -k 3s 300s bun --tsconfig-override=../../../core/tsconfig.json run-native.ts ../../results/stackup jlcpcb_standard
bash verify.sh ../../results/stackup
```

[View the complete board](snapshots/stackup-board.png) or [inspect DDR by layer](snapshots/stackup-layers.png). With this preset, all 152 nets connected, all 10 length and 3 coupling checks passed, and 38 of 49 timed paths had at least one section without adjacent ground.

The preset supplies a specific dielectric stack for comparison. OrangeCrab r0.2.1 does not specify the original dielectric thicknesses. The board keeps its explicit geometry and clearances. This check does not certify fabrication, impedance or propagation delay.

## Earlier platform experiment

This opt-in runner routes [OrangeCrab r0.2.1](../../full-boards/orangecrab) from the TSX placement and netlist. Core delegates its local routing stages to a custom platform adapter. Importing the fixture by itself still uses the normal routers. The experiment is separate from the ten DDR benchmarks.

![Full board with the memory interface highlighted](snapshots/board.png)

[Inspect the DDR traces by layer](snapshots/layers.png)

### Reproduce the platform experiment

Use sibling checkouts with their dependencies installed. These revisions reproduce the circuit JSON used for the snapshots.

| Directory | Revision |
|---|---|
| `core-ddr-benchmark` | [f699400](https://github.com/ShiboSoftwareDev/core-ddr-benchmark/commit/f6994002f1b7acb3f7d39843f295aff6db6805b4) |
| `core` | [c2788e1](https://github.com/tscircuit/core/commit/c2788e113cfd1650e4cd53f0ec72d7d57a7f6f7b) |
| `bus-lanes-solver` | [90426bb](https://github.com/tscircuit/bus-lanes-solver/commit/90426bb1b29d0fe6cc04749265aac413ac85a2a1) |
| `fanout-solver` | [01a091c](https://github.com/tscircuit/fanout-solver/commit/01a091cfbfe15d821f9404f9558edd7d88ba62b2) |

The runner imports Core and Bus Lanes from source. Link `@tscircuit/fanout-solver` in both checkouts to the Fanout revision above using Bun links or symlinks. The platform adapter handles the ground phases, so no Fanout PR is required.

The verified run used Core’s `node_modules` for the benchmark’s peer dependencies, with React 19.3.1, props 0.0.755, checks 0.0.286 and capacity-autorouter 0.0.1187.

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
