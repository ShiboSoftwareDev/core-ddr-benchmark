import type { ReactElement } from "react"
import { loadNativeSource } from "./load-native-source"
import { NativePart } from "../circuits/native-part"

const source = loadNativeSource("a13")

/** Original PCB geometry in board-world mm: +X right, +Y up, +Z above.
 * Bus Lanes coordinates native fanouts; no copper or via sites are supplied. */
export default function Circuit(): ReactElement {
  return (
    <board
      title="Allwinner A13 SBC"
      width={80}
      height={42}
      layers={4}
      schematicDisabled
      autorouter="auto_local"
      isViaInPadAllowed={false}
      minTraceWidth={0.1016}
      minTraceToPadEdgeClearance={0.1249}
      minViaEdgeToPadEdgeClearance={0.1249}
      minViaPadDiameter={0.45}
      minViaHoleDiameter={0.3}
    >
      <autoroutingphase
        name="BUSES"
        phaseIndex={0}
        autorouter="bus_lanes"
        connections={[
          "N022_d00",
          "N023_d01",
          "N024_d02",
          "N025_d03",
          "N026_d04",
          "N027_d05",
          "N028_d06",
          "N029_d07",
          "N060_ddr_d0",
          "N061_ddr_d1",
          "N068_ddr_d2",
          "N069_ddr_d3",
          "N070_ddr_d4",
          "N071_ddr_d5",
          "N072_ddr_d6",
          "N073_ddr_d7",
          "N076_ddr_dm0",
          "N078_ddr_dqs0_",
          "N079_ddr_dqs0_",
          "N086_dm0",
          "N088_dqs0_",
          "N089_dqs0_",
          "N030_d08",
          "N031_d09",
          "N032_d10",
          "N033_d11",
          "N034_d12",
          "N035_d13",
          "N036_d14",
          "N037_d15",
          "N062_ddr_d10",
          "N063_ddr_d11",
          "N064_ddr_d12",
          "N065_ddr_d13",
          "N066_ddr_d14",
          "N067_ddr_d15",
          "N074_ddr_d8",
          "N075_ddr_d9",
          "N077_ddr_dm1",
          "N080_ddr_dqs1_",
          "N081_ddr_dqs1_",
          "N087_dm1",
          "N090_dqs1_",
          "N091_dqs1_",
          "N019_ck_",
          "N020_ck_",
          "N057_ddr_ck_",
          "N058_ddr_ck_",
          "N000_a00",
          "N001_a01",
          "N002_a02",
          "N003_a03",
          "N004_a04",
          "N005_a05",
          "N006_a06",
          "N007_a07",
          "N008_a08",
          "N009_a09",
          "N010_a10",
          "N011_a11",
          "N012_a12",
          "N013_a13",
          "N014_a14",
          "N015_ba0",
          "N016_ba1",
          "N017_ba2",
          "N018_cas",
          "N021_cke",
          "N038_ddr_a0",
          "N039_ddr_a1",
          "N040_ddr_a10",
          "N041_ddr_a11",
          "N042_ddr_a12",
          "N043_ddr_a13",
          "N044_ddr_a14",
          "N045_ddr_a2",
          "N046_ddr_a3",
          "N047_ddr_a4",
          "N048_ddr_a5",
          "N049_ddr_a6",
          "N050_ddr_a7",
          "N051_ddr_a8",
          "N052_ddr_a9",
          "N053_ddr_ba0",
          "N054_ddr_ba1",
          "N055_ddr_ba2",
          "N056_ddr_cas",
          "N059_ddr_cke",
          "N082_ddr_odt",
          "N083_ddr_ras",
          "N085_ddr_we",
          "N092_odt",
          "N093_ras",
          "N095_we",
        ]}
      />
      <autoroutingphase name="REMAINING" autorouter="auto_local" />
      <NativePart part={source.parts[0]} />
      <NativePart part={source.parts[1]} />
      <NativePart part={source.parts[2]} />
      <NativePart part={source.parts[3]} />
      <NativePart part={source.parts[4]} />
      <NativePart part={source.parts[5]} />
      <NativePart part={source.parts[6]} />
      <NativePart part={source.parts[7]} />
      <NativePart part={source.parts[8]} />
      <NativePart part={source.parts[9]} />
      <NativePart part={source.parts[10]} />
      <NativePart part={source.parts[11]} />
      <NativePart part={source.parts[12]} />
      <NativePart part={source.parts[13]} />
      <NativePart part={source.parts[14]} />
      <NativePart part={source.parts[15]} />
      <NativePart part={source.parts[16]} />
      <NativePart part={source.parts[17]} />
      <NativePart part={source.parts[18]} />
      <NativePart part={source.parts[19]} />
      <trace
        name="N000_a00"
        from=".U100 > .pin64"
        to=".RN7 > .pin5"
        thickness={0.1016}
      />
      <trace
        name="N001_a01"
        from=".RN9 > .pin7"
        to=".U100 > .pin52"
        thickness={0.1016}
      />
      <trace
        name="N002_a02"
        from=".RN6 > .pin7"
        to=".U100 > .pin66"
        thickness={0.1016}
      />
      <trace
        name="N003_a03"
        from=".RN6 > .pin8"
        to=".U100 > .pin65"
        thickness={0.1016}
      />
      <trace
        name="N004_a04"
        from=".RN9 > .pin8"
        to=".U100 > .pin51"
        thickness={0.1016}
      />
      <trace
        name="N005_a05"
        from=".RN6 > .pin6"
        to=".U100 > .pin67"
        thickness={0.1016}
      />
      <trace
        name="N006_a06"
        from=".RN9 > .pin6"
        to=".U100 > .pin54"
        thickness={0.1016}
      />
      <trace
        name="N007_a07"
        from=".RN5 > .pin6"
        to=".U100 > .pin71"
        thickness={0.1016}
      />
      <trace
        name="N008_a08"
        from=".RN9 > .pin5"
        to=".U100 > .pin55"
        thickness={0.1016}
      />
      <trace
        name="N009_a09"
        from=".RN5 > .pin8"
        to=".U100 > .pin69"
        thickness={0.1016}
      />
      <trace
        name="N010_a10"
        from=".RN10 > .pin7"
        to=".U100 > .pin48"
        thickness={0.1016}
      />
      <trace
        name="N011_a11"
        from=".RN8 > .pin8"
        to=".U100 > .pin56"
        thickness={0.1016}
      />
      <trace
        name="N012_a12"
        from=".RN10 > .pin5"
        to=".U100 > .pin50"
        thickness={0.1016}
      />
      <trace
        name="N013_a13"
        from=".RN6 > .pin5"
        to=".U100 > .pin68"
        thickness={0.1016}
      />
      <trace
        name="N014_a14"
        from=".RN8 > .pin7"
        to=".U100 > .pin57"
        thickness={0.1016}
      />
      <trace
        name="N015_ba0"
        from=".U100 > .pin63"
        to=".RN7 > .pin6"
        thickness={0.1016}
      />
      <trace
        name="N016_ba1"
        from=".RN10 > .pin6"
        to=".U100 > .pin49"
        thickness={0.1016}
      />
      <trace
        name="N017_ba2"
        from=".U100 > .pin61"
        to=".RN7 > .pin7"
        thickness={0.1016}
      />
      <trace
        name="N018_cas"
        from=".RN8 > .pin5"
        to=".U100 > .pin59"
        thickness={0.1016}
      />
      <trace
        name="N019_ck_"
        from=".R2 > .pin2"
        to=".U100 > .pin45"
        thickness={0.127}
      />
      <trace
        name="N020_ck_"
        from=".R3 > .pin2"
        to=".U100 > .pin46"
        thickness={0.127}
      />
      <trace
        name="N021_cke"
        from=".RN10 > .pin8"
        to=".U100 > .pin47"
        thickness={0.127}
      />
      <trace
        name="N022_d00"
        from=".RN4 > .pin5"
        to=".U100 > .pin22"
        thickness={0.1016}
      />
      <trace
        name="N023_d01"
        from=".RN1 > .pin8"
        to=".U100 > .pin40"
        thickness={0.1016}
      />
      <trace
        name="N024_d02"
        from=".RN4 > .pin6"
        to=".U100 > .pin21"
        thickness={0.1016}
      />
      <trace
        name="N025_d03"
        from=".RN1 > .pin7"
        to=".U100 > .pin41"
        thickness={0.1016}
      />
      <trace
        name="N026_d04"
        from=".RN4 > .pin8"
        to=".U100 > .pin19"
        thickness={0.1016}
      />
      <trace
        name="N027_d05"
        from=".RN1 > .pin5"
        to=".U100 > .pin44"
        thickness={0.1016}
      />
      <trace
        name="N028_d06"
        from=".RN4 > .pin7"
        to=".U100 > .pin20"
        thickness={0.1016}
      />
      <trace
        name="N029_d07"
        from=".RN1 > .pin6"
        to=".U100 > .pin42"
        thickness={0.1016}
      />
      <trace
        name="N030_d08"
        from=".RN2 > .pin7"
        to=".U100 > .pin37"
        thickness={0.1016}
      />
      <trace
        name="N031_d09"
        from=".RN3 > .pin7"
        to=".U100 > .pin25"
        thickness={0.1016}
      />
      <trace
        name="N032_d10"
        from=".RN2 > .pin5"
        to=".U100 > .pin39"
        thickness={0.1016}
      />
      <trace
        name="N033_d11"
        from=".RN3 > .pin8"
        to=".U100 > .pin24"
        thickness={0.1016}
      />
      <trace
        name="N034_d12"
        from=".RN2 > .pin8"
        to=".U100 > .pin36"
        thickness={0.1016}
      />
      <trace
        name="N035_d13"
        from=".RN3 > .pin6"
        to=".U100 > .pin26"
        thickness={0.1016}
      />
      <trace
        name="N036_d14"
        from=".RN2 > .pin6"
        to=".U100 > .pin38"
        thickness={0.1016}
      />
      <trace
        name="N037_d15"
        from=".RN3 > .pin5"
        to=".U100 > .pin27"
        thickness={0.1016}
      />
      <trace
        name="N038_ddr_a0"
        from=".U200 > .pin75"
        to=".RN7 > .pin4"
        thickness={0.1016}
      />
      <trace
        name="N039_ddr_a1"
        from=".RN9 > .pin2"
        to=".U200 > .pin82"
        thickness={0.1016}
      />
      <trace
        name="N040_ddr_a10"
        from=".RN10 > .pin2"
        to=".U200 > .pin64"
        thickness={0.1016}
      />
      <trace
        name="N041_ddr_a11"
        from=".U200 > .pin88"
        to=".RN8 > .pin1"
        thickness={0.1016}
      />
      <trace
        name="N042_ddr_a12"
        from=".RN10 > .pin4"
        to=".U200 > .pin76"
        thickness={0.1016}
      />
      <trace
        name="N043_ddr_a13"
        from=".RN6 > .pin4"
        to=".U200 > .pin93"
        thickness={0.1016}
      />
      <trace
        name="N044_ddr_a14"
        from=".U200 > .pin94"
        to=".RN8 > .pin2"
        thickness={0.1016}
      />
      <trace
        name="N045_ddr_a2"
        from=".RN6 > .pin2"
        to=".U200 > .pin81"
        thickness={0.1016}
      />
      <trace
        name="N046_ddr_a3"
        from=".RN6 > .pin1"
        to=".U200 > .pin74"
        thickness={0.1016}
      />
      <trace
        name="N047_ddr_a4"
        from=".RN9 > .pin1"
        to=".U200 > .pin83"
        thickness={0.1016}
      />
      <trace
        name="N048_ddr_a5"
        from=".RN6 > .pin3"
        to=".U200 > .pin80"
        thickness={0.1016}
      />
      <trace
        name="N049_ddr_a6"
        from=".RN9 > .pin3"
        to=".U200 > .pin89"
        thickness={0.1016}
      />
      <trace
        name="N050_ddr_a7"
        from=".RN5 > .pin3"
        to=".U200 > .pin86"
        thickness={0.1016}
      />
      <trace
        name="N051_ddr_a8"
        from=".RN9 > .pin4"
        to=".U200 > .pin95"
        thickness={0.1016}
      />
      <trace
        name="N052_ddr_a9"
        from=".RN5 > .pin1"
        to=".U200 > .pin87"
        thickness={0.1016}
      />
      <trace
        name="N053_ddr_ba0"
        from=".U200 > .pin68"
        to=".RN7 > .pin3"
        thickness={0.1016}
      />
      <trace
        name="N054_ddr_ba1"
        from=".RN10 > .pin3"
        to=".U200 > .pin77"
        thickness={0.1016}
      />
      <trace
        name="N055_ddr_ba2"
        from=".U200 > .pin69"
        to=".RN7 > .pin2"
        thickness={0.1016}
      />
      <trace
        name="N056_ddr_cas"
        from=".U200 > .pin57"
        to=".RN8 > .pin4"
        thickness={0.1016}
      />
      <trace
        name="N057_ddr_ck_"
        from=".R2 > .pin1"
        to=".U200 > .pin52"
        thickness={0.1016}
      />
      <trace
        name="N058_ddr_ck_"
        from=".U200 > .pin58"
        to=".R3 > .pin1"
        thickness={0.1016}
      />
      <trace
        name="N059_ddr_cke"
        from=".RN10 > .pin1"
        to=".U200 > .pin60"
        thickness={0.1016}
      />
      <trace
        name="N060_ddr_d0"
        from=".RN4 > .pin4"
        to=".U200 > .pin27"
        thickness={0.1016}
      />
      <trace
        name="N061_ddr_d1"
        from=".RN1 > .pin1"
        to=".U200 > .pin34"
        thickness={0.1016}
      />
      <trace
        name="N062_ddr_d10"
        from=".U200 > .pin17"
        to=".RN2 > .pin4"
        thickness={0.1016}
      />
      <trace
        name="N063_ddr_d11"
        from=".U200 > .pin14"
        to=".RN3 > .pin1"
        thickness={0.1016}
      />
      <trace
        name="N064_ddr_d12"
        from=".U200 > .pin4"
        to=".RN2 > .pin1"
        thickness={0.1016}
      />
      <trace
        name="N065_ddr_d13"
        from=".U200 > .pin2"
        to=".RN3 > .pin3"
        thickness={0.1016}
      />
      <trace
        name="N066_ddr_d14"
        from=".U200 > .pin11"
        to=".RN2 > .pin3"
        thickness={0.1016}
      />
      <trace
        name="N067_ddr_d15"
        from=".U200 > .pin3"
        to=".RN3 > .pin4"
        thickness={0.1016}
      />
      <trace
        name="N068_ddr_d2"
        from=".RN4 > .pin3"
        to=".U200 > .pin32"
        thickness={0.1016}
      />
      <trace
        name="N069_ddr_d3"
        from=".RN1 > .pin2"
        to=".U200 > .pin35"
        thickness={0.1016}
      />
      <trace
        name="N070_ddr_d4"
        from=".RN4 > .pin1"
        to=".U200 > .pin45"
        thickness={0.1016}
      />
      <trace
        name="N071_ddr_d5"
        from=".RN1 > .pin4"
        to=".U200 > .pin47"
        thickness={0.1016}
      />
      <trace
        name="N072_ddr_d6"
        from=".RN4 > .pin2"
        to=".U200 > .pin38"
        thickness={0.1016}
      />
      <trace
        name="N073_ddr_d7"
        from=".RN1 > .pin3"
        to=".U200 > .pin46"
        thickness={0.1016}
      />
      <trace
        name="N074_ddr_d8"
        from=".U200 > .pin22"
        to=".RN2 > .pin2"
        thickness={0.1016}
      />
      <trace
        name="N075_ddr_d9"
        from=".U200 > .pin15"
        to=".RN3 > .pin2"
        thickness={0.1016}
      />
      <trace
        name="N076_ddr_dm0"
        from=".R14 > .pin1"
        to=".U200 > .pin28"
        thickness={0.1016}
      />
      <trace
        name="N077_ddr_dm1"
        from=".U200 > .pin21"
        to=".R15 > .pin1"
        thickness={0.1016}
      />
      <trace
        name="N078_ddr_dqs0_"
        from=".U200 > .pin33"
        to=".R10 > .pin1"
        thickness={0.1016}
      />
      <trace
        name="N079_ddr_dqs0_"
        from=".R11 > .pin1"
        to=".U200 > .pin39"
        thickness={0.1016}
      />
      <trace
        name="N080_ddr_dqs1_"
        from=".R12 > .pin1"
        to=".U200 > .pin16"
        thickness={0.1016}
      />
      <trace
        name="N081_ddr_dqs1_"
        from=".U200 > .pin10"
        to=".R13 > .pin1"
        thickness={0.1016}
      />
      <trace
        name="N082_ddr_odt"
        from=".RN5 > .pin4"
        to=".U200 > .pin55"
        thickness={0.1016}
      />
      <trace
        name="N083_ddr_ras"
        from=".U200 > .pin51"
        to=".RN8 > .pin3"
        thickness={0.1016}
      />
      <trace
        name="N084_ddr_rst"
        from=".RN5 > .pin2"
        to=".U200 > .pin92"
        thickness={0.1016}
      />
      <trace
        name="N085_ddr_we"
        from=".U200 > .pin63"
        to=".RN7 > .pin1"
        thickness={0.1016}
      />
      <trace
        name="N086_dm0"
        from=".R14 > .pin2"
        to=".U100 > .pin29"
        thickness={0.127}
      />
      <trace
        name="N087_dm1"
        from=".U100 > .pin28"
        to=".R15 > .pin2"
        thickness={0.127}
      />
      <trace
        name="N088_dqs0_"
        from=".R10 > .pin2"
        to=".U100 > .pin31"
        thickness={0.127}
      />
      <trace
        name="N089_dqs0_"
        from=".R11 > .pin2"
        to=".U100 > .pin32"
        thickness={0.127}
      />
      <trace
        name="N090_dqs1_"
        from=".R12 > .pin2"
        to=".U100 > .pin33"
        thickness={0.127}
      />
      <trace
        name="N091_dqs1_"
        from=".U100 > .pin34"
        to=".R13 > .pin2"
        thickness={0.127}
      />
      <trace
        name="N092_odt"
        from=".RN5 > .pin5"
        to=".U100 > .pin72"
        thickness={0.1016}
      />
      <trace
        name="N093_ras"
        from=".RN8 > .pin6"
        to=".U100 > .pin58"
        thickness={0.1016}
      />
      <trace
        name="N094_rst"
        from=".RN5 > .pin7"
        to=".U100 > .pin70"
        thickness={0.1016}
      />
      <trace
        name="N095_we"
        from=".U100 > .pin60"
        to=".RN7 > .pin8"
        thickness={0.1016}
      />
      <bus
        name="U200_byte0"
        connections={[
          "N022_d00",
          "N023_d01",
          "N024_d02",
          "N025_d03",
          "N026_d04",
          "N027_d05",
          "N028_d06",
          "N029_d07",
          "N060_ddr_d0",
          "N061_ddr_d1",
          "N068_ddr_d2",
          "N069_ddr_d3",
          "N070_ddr_d4",
          "N071_ddr_d5",
          "N072_ddr_d6",
          "N073_ddr_d7",
          "N076_ddr_dm0",
          "N078_ddr_dqs0_",
          "N079_ddr_dqs0_",
          "N086_dm0",
          "N088_dqs0_",
          "N089_dqs0_",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "bottom"]}
      />
      <bus
        name="U200_byte1"
        connections={[
          "N030_d08",
          "N031_d09",
          "N032_d10",
          "N033_d11",
          "N034_d12",
          "N035_d13",
          "N036_d14",
          "N037_d15",
          "N062_ddr_d10",
          "N063_ddr_d11",
          "N064_ddr_d12",
          "N065_ddr_d13",
          "N066_ddr_d14",
          "N067_ddr_d15",
          "N074_ddr_d8",
          "N075_ddr_d9",
          "N077_ddr_dm1",
          "N080_ddr_dqs1_",
          "N081_ddr_dqs1_",
          "N087_dm1",
          "N090_dqs1_",
          "N091_dqs1_",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "bottom"]}
      />
      <bus
        name="U200_clock"
        connections={["N019_ck_", "N020_ck_", "N057_ddr_ck_", "N058_ddr_ck_"]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "bottom"]}
      />
      <bus
        name="U200_address_command"
        connections={[
          "N000_a00",
          "N001_a01",
          "N002_a02",
          "N003_a03",
          "N004_a04",
          "N005_a05",
          "N006_a06",
          "N007_a07",
          "N008_a08",
          "N009_a09",
          "N010_a10",
          "N011_a11",
          "N012_a12",
          "N013_a13",
          "N014_a14",
          "N015_ba0",
          "N016_ba1",
          "N017_ba2",
          "N018_cas",
          "N021_cke",
          "N038_ddr_a0",
          "N039_ddr_a1",
          "N040_ddr_a10",
          "N041_ddr_a11",
          "N042_ddr_a12",
          "N043_ddr_a13",
          "N044_ddr_a14",
          "N045_ddr_a2",
          "N046_ddr_a3",
          "N047_ddr_a4",
          "N048_ddr_a5",
          "N049_ddr_a6",
          "N050_ddr_a7",
          "N051_ddr_a8",
          "N052_ddr_a9",
          "N053_ddr_ba0",
          "N054_ddr_ba1",
          "N055_ddr_ba2",
          "N056_ddr_cas",
          "N059_ddr_cke",
          "N082_ddr_odt",
          "N083_ddr_ras",
          "N085_ddr_we",
          "N092_odt",
          "N093_ras",
          "N095_we",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "bottom"]}
      />
      <differentialpair
        name="U200_DQS0"
        positiveConnection="N078_ddr_dqs0_"
        negativeConnection="N079_ddr_dqs0_"
        pcbTraceGap={0.1249}
        maxUncoupledLength={7.5}
      />
      <differentialpair
        name="U200_DQS1"
        positiveConnection="N080_ddr_dqs1_"
        negativeConnection="N081_ddr_dqs1_"
        pcbTraceGap={0.1249}
        maxUncoupledLength={7.5}
      />
      <differentialpair
        name="U200_clock"
        positiveConnection="N057_ddr_ck_"
        negativeConnection="N058_ddr_ck_"
        pcbTraceGap={0.1249}
        maxUncoupledLength={7.5}
      />
      <differentialpair
        name="U100_DQS0"
        positiveConnection="N088_dqs0_"
        negativeConnection="N089_dqs0_"
        pcbTraceGap={0.1249}
        maxUncoupledLength={7.5}
      />
      <differentialpair
        name="U100_DQS1"
        positiveConnection="N090_dqs1_"
        negativeConnection="N091_dqs1_"
        pcbTraceGap={0.1249}
        maxUncoupledLength={7.5}
      />
      <differentialpair
        name="U100_clock"
        positiveConnection="N019_ck_"
        negativeConnection="N020_ck_"
        pcbTraceGap={0.1249}
        maxUncoupledLength={7.5}
      />
    </board>
  )
}
