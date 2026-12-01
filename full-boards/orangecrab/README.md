# OrangeCrab r0.2.1

This is the complete six-layer ECP5 development board. Its 163 footprints include the FPGA, DDR3L, SPI flash, 48 MHz oscillator, microSD socket, USB-C port, battery charger, regulators and Feather headers. The board declares all 170 named nets. Of those, 152 have at least two distinct terminals.

The fixture preserves the native outline, placement, pad geometry and net membership. tscircuit generates the copper from the TSX. The original 7,280 track segments, 441 vias and saved zone fills are omitted. The zone boundaries are used for fresh copper pours.

- [Hardware drawing and layout source](https://github.com/orangecrab-fpga/orangecrab-hardware/tree/c511d569fe2af39467041f888bc231020f40c6ac/hardware/orangecrab_r0.2.1)
- [Source extraction and TSX fixture](https://github.com/ShiboSoftwareDev/core-ddr-benchmark/tree/5b875b99c32fd575bb52366cae43a71eea449d6d/full-boards)
- [Hardware license](../../licenses/CERN-OHL-1.2.txt)
