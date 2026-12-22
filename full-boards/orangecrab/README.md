# OrangeCrab r0.2.1 with spaced peripherals

This six-layer routing fixture uses the complete OrangeCrab FPGA development board. It includes all 163 footprints and 170 named nets. The 152 multi-terminal nets cover DDR3L, SPI flash, USB-C, microSD, power and the Feather headers.

The fixture in benchmark PR #9 moves 12 header, indicator and button footprints toward the perimeter. The board measures 90.70 × 75.97 mm. The FPGA and RAM centers are 13.73 mm apart, as on the original hardware. The compressed source is the output of that fixture’s `createPeripheralLayout` applied to its `ecp5.json.gz`. [Placement source](https://github.com/ShiboSoftwareDev/core-ddr-benchmark/blob/a3679559d6027aea2c441c1078853d58925d3a12/full-boards/ecp5.tsx) · [Spaced placement SVG](https://raw.githubusercontent.com/ShiboSoftwareDev/core-ddr-benchmark/a3679559d6027aea2c441c1078853d58925d3a12/full-boards/previews/ecp5-after.svg)

All entry points start with zero traces and vias. Bus Lanes handles the 49 timed FPGA-to-memory connections. The local autorouter attaches both clock termination resistors and routes reset. The byte groups follow the U4 ball map. The two KiCad length classes are checked separately because their strobe labels are reversed relative to that map.

- `memory-only.tsx` runs these two phases with all parts, pad assignments, nets and the inner1 plane present. It measures the memory interface in isolation. Unrouted ground, peripheral and power pins are expected in this run.
- `board.tsx` also requests 252 surface ground drops, 93 other signals and eight power nets. Two plated ground pins contact the plane directly. The ground net uses a 0.15 mm nominal width and 0.089 mm escapes. Only the inner1 ground pour is modeled.

The spaced fixture leaves inner3 and inner4 available to the signal solver. In the hardware file, inner4 carries ground and inner3 carries power and VREF zones. `reference-layers.tsx` requests the same full circuit while limiting DDR buses to the hardware's signal layers (top, inner2 and bottom). This tests layer pressure. The omitted zones and the moved footprints still distinguish this fixture from the manufactured board.

[Original hardware](https://github.com/orangecrab-fpga/orangecrab-hardware/tree/c511d569fe2af39467041f888bc231020f40c6ac/hardware/orangecrab_r0.2.1) · [Hardware license](../../licenses/CERN-OHL-1.2.txt)
