# OrangeCrab r0.2.1 with spaced peripherals

This six-layer routing fixture uses the complete OrangeCrab FPGA development board. It includes all 163 footprints and 170 named nets. The 152 multi-terminal nets cover DDR3L, SPI flash, USB-C, microSD, power and the Feather headers.

The fixture in benchmark PR #9 moves 12 header, indicator and button footprints toward the perimeter. The board measures 90.70 × 75.97 mm. The FPGA and RAM centers are 13.73 mm apart, as on the original hardware. The compressed source is the output of that fixture’s `createPeripheralLayout` applied to its `ecp5.json.gz`. [Placement source](https://github.com/ShiboSoftwareDev/core-ddr-benchmark/blob/a3679559d6027aea2c441c1078853d58925d3a12/full-boards/ecp5.tsx) · [Spaced placement SVG](https://raw.githubusercontent.com/ShiboSoftwareDev/core-ddr-benchmark/a3679559d6027aea2c441c1078853d58925d3a12/full-boards/previews/ecp5-after.svg)

Routing starts with zero traces and vias. The first phase uses fanout to connect 252 surface ground pins to the inner1 ground plane. Two plated ground pins contact the plane directly. The plane follows the spaced board outline, as it follows the original outline on the hardware. The design specifies solid connections, 0.1 mm pour clearance, 0.15 mm nominal ground traces and 0.089 mm ground escapes. Bus lanes route the two DDR data bytes on the other layers. The local autorouter handles the remaining DDR, signal and power connections. The other native pours are omitted in this fixture.

[Original hardware](https://github.com/orangecrab-fpga/orangecrab-hardware/tree/c511d569fe2af39467041f888bc231020f40c6ac/hardware/orangecrab_r0.2.1) · [Hardware license](../../licenses/CERN-OHL-1.2.txt)
