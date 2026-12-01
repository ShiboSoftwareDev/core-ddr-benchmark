# OrangeCrab r0.2.1 with spaced peripherals

This six-layer routing fixture uses the complete OrangeCrab FPGA development board. It includes all 163 footprints and 170 named nets. The 152 multi-terminal nets cover DDR3L, SPI flash, USB-C, microSD, power and the Feather headers.

The fixture in benchmark PR #9 moves 12 header, indicator and button footprints toward the perimeter. The board measures 90.70 × 75.97 mm. The FPGA and RAM centers are 13.73 mm apart, as on the original hardware. The compressed source is the output of that fixture’s `createPeripheralLayout` applied to its `ecp5.json.gz`. [Placement source](https://github.com/ShiboSoftwareDev/core-ddr-benchmark/blob/a3679559d6027aea2c441c1078853d58925d3a12/full-boards/ecp5.tsx) · [Spaced placement SVG](https://raw.githubusercontent.com/ShiboSoftwareDev/core-ddr-benchmark/a3679559d6027aea2c441c1078853d58925d3a12/full-boards/previews/ecp5-after.svg)

Routing starts from empty copper. Bus lanes route the two DDR data bytes first. The local autorouter then routes the remaining DDR signals, other signals and power nets in order. This version routes the power nets as traces and omits the original board’s copper pours.

[Original hardware](https://github.com/orangecrab-fpga/orangecrab-hardware/tree/c511d569fe2af39467041f888bc231020f40c6ac/hardware/orangecrab_r0.2.1) · [Hardware license](../../licenses/CERN-OHL-1.2.txt)
