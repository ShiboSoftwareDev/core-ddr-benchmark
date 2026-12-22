# OrangeCrab r0.2.1

[board.tsx](board.tsx) requests the entire board on its 50.80 × 22.86 mm outline. It starts with component placement and connectivity. No trace, via or routing result is supplied. This fixture runs separately from the ten DDR subsystem benchmarks.

The [original KiCad design](https://github.com/orangecrab-fpga/orangecrab-hardware/tree/c511d569fe2af39467041f888bc231020f40c6ac/hardware/orangecrab_r0.2.1) by Gregory Davill is distributed under [CERN OHL 1.2](../../licenses/CERN-OHL-1.2.txt). The compressed input uses the net and footprint export from [the earlier full-board fixture](https://github.com/ShiboSoftwareDev/core-ddr-benchmark/tree/023c4a4/full-boards/orangecrab). The original KiCad file supplies the footprint positions, edge cuts and pour exclusions.

- All 163 footprints and 893 pads and holes retain their original positions. J1 and J2 have plated half-holes that straddle the milled edge. Only those two parts allow copper off the outline.
- The corner arcs use inward chords with less than 0.001 mm radial error. Six rectangles represent the five pour exclusions, including one L shape. They allow tracks and vias.
- The 170 named nets include 18 single-pin nets declared on their components. The remaining 152 include 50 memory signals. The strobe names in the schematic are reversed relative to the U4 byte lanes. The TSX declares both the RAM ball groups and the original layout classes.
- Only inner1 is dedicated to ground. The manufactured board also dedicates inner4 to ground and uses inner3 for supply and reference regions. Timing checks here measure planar length.

Use [memory-only.tsx](memory-only.tsx) to route just the memory interface with all footprints present. [reference-layers.tsx](reference-layers.tsx) restricts the DDR carriers to top, inner2 and bottom. It leaves the omitted pours unchanged.

![Earlier and restored placements at the same scale](placement.png)
