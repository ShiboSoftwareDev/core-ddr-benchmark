import type { ReactElement } from "react"
import { loadNativeSource } from "./load-native-source"
import { NativePart } from "../circuits/native-part"

const source = loadNativeSource("orangecrab")

/** Original PCB geometry in board-world mm: +X right, +Y up, +Z above.
 * Fanout groups translate chip-local positions; no copper or via sites are supplied. */
export default function Circuit(): ReactElement {
  return (
    <board
      title="OrangeCrab rev 0.2.1 ECP5 DDR3"
      width={50.80000000000001}
      height={22.86}
      layers={6}
      schematicDisabled
      autorouter="auto_local"
      isViaInPadAllowed={false}
      minTraceWidth={0.0889}
      minTraceToPadEdgeClearance={0.089}
      minViaEdgeToPadEdgeClearance={0.089}
      minViaPadDiameter={0.28}
      minViaHoleDiameter={0.15}
    >
      <autoroutingphase
        name="BUSES"
        phaseIndex={0}
        autorouter="bus_lanes"
        connections={[
          "N024_RAM_D0",
          "N025_RAM_D1",
          "N032_RAM_D2",
          "N033_RAM_D3",
          "N034_RAM_D4",
          "N035_RAM_D5",
          "N036_RAM_D6",
          "N037_RAM_D7",
          "N040_RAM_LDM",
          "N047_RAM_UDQS_",
          "N048_RAM_UDQS_",
          "N026_RAM_D10",
          "N027_RAM_D11",
          "N028_RAM_D12",
          "N029_RAM_D13",
          "N030_RAM_D14",
          "N031_RAM_D15",
          "N038_RAM_D8",
          "N039_RAM_D9",
          "N041_RAM_LDQS_",
          "N042_RAM_LDQS_",
          "N046_RAM_UDM",
          ".U3 > .pin278",
          ".U3 > .pin279",
          "N000_RAM_A0",
          "N001_RAM_A1",
          "N002_RAM_A10",
          "N003_RAM_A11",
          "N004_RAM_A12",
          "N005_RAM_A13",
          "N006_RAM_A14",
          "N007_RAM_A15",
          "N008_RAM_A2",
          "N009_RAM_A3",
          "N010_RAM_A4",
          "N011_RAM_A5",
          "N012_RAM_A6",
          "N013_RAM_A7",
          "N014_RAM_A8",
          "N015_RAM_A9",
          "N016_RAM_BA0",
          "N017_RAM_BA1",
          "N018_RAM_BA2",
          "N019_RAM_CAS_",
          "N022_RAM_CKE",
          "N023_RAM_CS_",
          "N043_RAM_ODT",
          "N044_RAM_RAS_",
          "N049_RAM_WE_",
        ]}
      />
      <autoroutingphase name="REMAINING" autorouter="auto_local" />
      <fanout
        name="U3_FANOUT"
        pcbX={1.289999999999992}
        pcbY={2.0499989999999855}
        autorouter="fanout"
        fanoutRoutingLayers={[
          "top",
          "inner1",
          "inner2",
          "inner3",
          "inner4",
          "bottom",
        ]}
      >
        <NativePart part={{ ...source.parts[0], x: 0, y: 0 }} />
      </fanout>
      <NativePart part={source.parts[1]} />
      <NativePart part={source.parts[2]} />
      <fanout
        name="U4_FANOUT"
        pcbX={14.939999999999998}
        pcbY={0.549999999999983}
        autorouter="fanout"
        fanoutRoutingLayers={[
          "top",
          "inner1",
          "inner2",
          "inner3",
          "inner4",
          "bottom",
        ]}
      >
        <NativePart part={{ ...source.parts[3], x: 0, y: 0 }} />
      </fanout>
      <trace
        name="N000_RAM_A0"
        from=".U3 > .pin49"
        to=".U4 > .pin22"
        thickness={0.121}
      />
      <trace
        name="N001_RAM_A1"
        from=".U3 > .pin18"
        to=".U4 > .pin15"
        thickness={0.121}
      />
      <trace
        name="N002_RAM_A10"
        from=".U3 > .pin92"
        to=".U4 > .pin33"
        thickness={0.121}
      />
      <trace
        name="N003_RAM_A11"
        from=".U3 > .pin17"
        to=".U4 > .pin9"
        thickness={0.121}
      />
      <trace
        name="N004_RAM_A12"
        from=".U3 > .pin76"
        to=".U4 > .pin21"
        thickness={0.121}
      />
      <trace
        name="N005_RAM_A13"
        from=".U3 > .pin2"
        to=".U4 > .pin4"
        thickness={0.121}
      />
      <trace
        name="N006_RAM_A14"
        from=".U3 > .pin15"
        to=".U4 > .pin3"
        thickness={0.121}
      />
      <trace
        name="N007_RAM_A15"
        from=".U3 > .pin94"
        to=".U4 > .pin27"
        thickness={0.121}
      />
      <trace
        name="N008_RAM_A2"
        from=".U3 > .pin34"
        to=".U4 > .pin16"
        thickness={0.121}
      />
      <trace
        name="N009_RAM_A3"
        from=".U3 > .pin31"
        to=".U4 > .pin23"
        thickness={0.121}
      />
      <trace
        name="N010_RAM_A4"
        from=".U3 > .pin47"
        to=".U4 > .pin14"
        thickness={0.121}
      />
      <trace
        name="N011_RAM_A5"
        from=".U3 > .pin50"
        to=".U4 > .pin17"
        thickness={0.121}
      />
      <trace
        name="N012_RAM_A6"
        from=".U3 > .pin33"
        to=".U4 > .pin8"
        thickness={0.121}
      />
      <trace
        name="N013_RAM_A7"
        from=".U3 > .pin16"
        to=".U4 > .pin11"
        thickness={0.121}
      />
      <trace
        name="N014_RAM_A8"
        from=".U3 > .pin1"
        to=".U4 > .pin2"
        thickness={0.121}
      />
      <trace
        name="N015_RAM_A9"
        from=".U3 > .pin3"
        to=".U4 > .pin10"
        thickness={0.121}
      />
      <trace
        name="N016_RAM_BA0"
        from=".U3 > .pin78"
        to=".U4 > .pin29"
        thickness={0.121}
      />
      <trace
        name="N017_RAM_BA1"
        from=".U3 > .pin93"
        to=".U4 > .pin20"
        thickness={0.121}
      />
      <trace
        name="N018_RAM_BA2"
        from=".U3 > .pin75"
        to=".U4 > .pin28"
        thickness={0.121}
      />
      <trace
        name="N019_RAM_CAS_"
        from=".U3 > .pin198"
        to=".U4 > .pin40"
        thickness={0.121}
      />
      <net
        name="N020_RAM_CK_"
        connectsTo={[".U3 > .pin278", ".R5 > .pin2", ".U4 > .pin45"]}
        nominalTraceWidth={0.0889}
      />
      <net
        name="N021_RAM_CK_"
        connectsTo={[".U3 > .pin279", ".R13 > .pin2", ".U4 > .pin39"]}
        nominalTraceWidth={0.0889}
      />
      <trace
        name="N022_RAM_CKE"
        from=".U3 > .pin274"
        to=".U4 > .pin37"
        thickness={0.121}
      />
      <trace
        name="N023_RAM_CS_"
        from=".U3 > .pin178"
        to=".U4 > .pin35"
        thickness={0.121}
      />
      <trace
        name="N024_RAM_D0"
        from=".U3 > .pin258"
        to=".U4 > .pin70"
        thickness={0.089}
      />
      <trace
        name="N025_RAM_D1"
        from=".U3 > .pin228"
        to=".U4 > .pin63"
        thickness={0.089}
      />
      <trace
        name="N026_RAM_D10"
        from=".U3 > .pin230"
        to=".U4 > .pin80"
        thickness={0.089}
      />
      <trace
        name="N027_RAM_D11"
        from=".U3 > .pin229"
        to=".U4 > .pin83"
        thickness={0.089}
      />
      <trace
        name="N028_RAM_D12"
        from=".U3 > .pin247"
        to=".U4 > .pin93"
        thickness={0.089}
      />
      <trace
        name="N029_RAM_D13"
        from=".U3 > .pin273"
        to=".U4 > .pin95"
        thickness={0.089}
      />
      <trace
        name="N030_RAM_D14"
        from=".U3 > .pin246"
        to=".U4 > .pin86"
        thickness={0.089}
      />
      <trace
        name="N031_RAM_D15"
        from=".U3 > .pin275"
        to=".U4 > .pin94"
        thickness={0.089}
      />
      <trace
        name="N032_RAM_D2"
        from=".U3 > .pin257"
        to=".U4 > .pin65"
        thickness={0.089}
      />
      <trace
        name="N033_RAM_D3"
        from=".U3 > .pin242"
        to=".U4 > .pin62"
        thickness={0.089}
      />
      <trace
        name="N034_RAM_D4"
        from=".U3 > .pin225"
        to=".U4 > .pin52"
        thickness={0.089}
      />
      <trace
        name="N035_RAM_D5"
        from=".U3 > .pin196"
        to=".U4 > .pin50"
        thickness={0.089}
      />
      <trace
        name="N036_RAM_D6"
        from=".U3 > .pin256"
        to=".U4 > .pin59"
        thickness={0.089}
      />
      <trace
        name="N037_RAM_D7"
        from=".U3 > .pin195"
        to=".U4 > .pin51"
        thickness={0.089}
      />
      <trace
        name="N038_RAM_D8"
        from=".U3 > .pin260"
        to=".U4 > .pin75"
        thickness={0.089}
      />
      <trace
        name="N039_RAM_D9"
        from=".U3 > .pin244"
        to=".U4 > .pin82"
        thickness={0.089}
      />
      <trace
        name="N040_RAM_LDM"
        from=".U3 > .pin245"
        to=".U4 > .pin69"
        thickness={0.089}
      />
      <trace
        name="N041_RAM_LDQS_"
        from=".U3 > .pin276"
        to=".U4 > .pin81"
        thickness={0.089}
      />
      <trace
        name="N042_RAM_LDQS_"
        from=".U3 > .pin262"
        to=".U4 > .pin87"
        thickness={0.089}
      />
      <trace
        name="N043_RAM_ODT"
        from=".U3 > .pin197"
        to=".U4 > .pin42"
        thickness={0.121}
      />
      <trace
        name="N044_RAM_RAS_"
        from=".U3 > .pin180"
        to=".U4 > .pin46"
        thickness={0.121}
      />
      <trace
        name="N045_RAM_RESET_"
        from=".U3 > .pin280"
        to=".U4 > .pin5"
        thickness={0.0889}
      />
      <trace
        name="N046_RAM_UDM"
        from=".U3 > .pin243"
        to=".U4 > .pin76"
        thickness={0.089}
      />
      <trace
        name="N047_RAM_UDQS_"
        from=".U3 > .pin226"
        to=".U4 > .pin64"
        thickness={0.089}
      />
      <trace
        name="N048_RAM_UDQS_"
        from=".U3 > .pin240"
        to=".U4 > .pin58"
        thickness={0.089}
      />
      <trace
        name="N049_RAM_WE_"
        from=".U3 > .pin179"
        to=".U4 > .pin34"
        thickness={0.121}
      />
      <bus
        name="U4_byte0"
        connections={[
          "N024_RAM_D0",
          "N025_RAM_D1",
          "N032_RAM_D2",
          "N033_RAM_D3",
          "N034_RAM_D4",
          "N035_RAM_D5",
          "N036_RAM_D6",
          "N037_RAM_D7",
          "N040_RAM_LDM",
          "N047_RAM_UDQS_",
          "N048_RAM_UDQS_",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={[
          "top",
          "inner1",
          "inner2",
          "inner3",
          "inner4",
          "bottom",
        ]}
      />
      <bus
        name="U4_byte1"
        connections={[
          "N026_RAM_D10",
          "N027_RAM_D11",
          "N028_RAM_D12",
          "N029_RAM_D13",
          "N030_RAM_D14",
          "N031_RAM_D15",
          "N038_RAM_D8",
          "N039_RAM_D9",
          "N041_RAM_LDQS_",
          "N042_RAM_LDQS_",
          "N046_RAM_UDM",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={[
          "top",
          "inner1",
          "inner2",
          "inner3",
          "inner4",
          "bottom",
        ]}
      />
      <bus
        name="U4_clock"
        connections={[".U3 > .pin278", ".U3 > .pin279"]}
        routingPhaseIndex={0}
        pcbAllowedLayers={[
          "top",
          "inner1",
          "inner2",
          "inner3",
          "inner4",
          "bottom",
        ]}
      />
      <bus
        name="DDR3_CTRL_LM1_0"
        connections={[
          "N000_RAM_A0",
          "N001_RAM_A1",
          "N002_RAM_A10",
          "N003_RAM_A11",
          "N004_RAM_A12",
          "N005_RAM_A13",
          "N006_RAM_A14",
          "N007_RAM_A15",
          "N008_RAM_A2",
          "N009_RAM_A3",
          "N010_RAM_A4",
          "N011_RAM_A5",
          "N012_RAM_A6",
          "N013_RAM_A7",
          "N014_RAM_A8",
          "N015_RAM_A9",
          "N016_RAM_BA0",
          "N017_RAM_BA1",
          "N018_RAM_BA2",
          "N019_RAM_CAS_",
          "N022_RAM_CKE",
          "N023_RAM_CS_",
          "N043_RAM_ODT",
          "N044_RAM_RAS_",
          "N049_RAM_WE_",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={[
          "top",
          "inner1",
          "inner2",
          "inner3",
          "inner4",
          "bottom",
        ]}
        maxLengthSkew={1}
      />
      <bus
        name="DDR3_DQS0_LM1_0"
        connections={[
          "N024_RAM_D0",
          "N025_RAM_D1",
          "N032_RAM_D2",
          "N033_RAM_D3",
          "N034_RAM_D4",
          "N035_RAM_D5",
          "N036_RAM_D6",
          "N037_RAM_D7",
          "N040_RAM_LDM",
          "N041_RAM_LDQS_",
          "N042_RAM_LDQS_",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={[
          "top",
          "inner1",
          "inner2",
          "inner3",
          "inner4",
          "bottom",
        ]}
        maxLengthSkew={1}
      />
      <bus
        name="DDR3_DQS1_LM1_0"
        connections={[
          "N026_RAM_D10",
          "N027_RAM_D11",
          "N028_RAM_D12",
          "N029_RAM_D13",
          "N030_RAM_D14",
          "N031_RAM_D15",
          "N038_RAM_D8",
          "N039_RAM_D9",
          "N046_RAM_UDM",
          "N047_RAM_UDQS_",
          "N048_RAM_UDQS_",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={[
          "top",
          "inner1",
          "inner2",
          "inner3",
          "inner4",
          "bottom",
        ]}
        maxLengthSkew={1}
      />
      <bus
        name="U4_inter_byte_DQS___9_9_"
        connections={[
          "N047_RAM_UDQS_",
          "N048_RAM_UDQS_",
          "N041_RAM_LDQS_",
          "N042_RAM_LDQS_",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={[
          "top",
          "inner1",
          "inner2",
          "inner3",
          "inner4",
          "bottom",
        ]}
        maxLengthSkew={2.54}
      />
      <differentialpair
        name="U4_DQS0"
        positiveConnection="N047_RAM_UDQS_"
        negativeConnection="N048_RAM_UDQS_"
        maxLengthSkew={0.254}
      />
      <differentialpair
        name="U4_DQS1"
        positiveConnection="N041_RAM_LDQS_"
        negativeConnection="N042_RAM_LDQS_"
        maxLengthSkew={0.254}
      />
      <differentialpair
        name="U4_clock"
        positiveConnection=".U3 > .pin278"
        negativeConnection=".U3 > .pin279"
        maxLengthSkew={0.254}
      />
    </board>
  )
}
