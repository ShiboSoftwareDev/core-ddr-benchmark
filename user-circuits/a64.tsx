import type { ReactElement } from "react"
import { loadNativeSource } from "./load-native-source"
import { NativePart } from "../circuits/native-part"

const source = loadNativeSource("a64")

/** Original PCB geometry in board-world mm: +X right, +Y up, +Z above.
 * Fanout groups translate chip-local positions; no copper or via sites are supplied. */
export default function Circuit(): ReactElement {
  return (
    <board
      title="OLIMEX A64-OLinuXino rev H"
      width={90}
      height={62.5}
      layers={6}
      schematicDisabled
      autorouter="auto_local"
      isViaInPadAllowed={false}
      minTraceWidth={0.127}
      minTraceToPadEdgeClearance={0.10668}
      minViaEdgeToPadEdgeClearance={0.10668}
      minViaPadDiameter={0.327}
      minViaHoleDiameter={0.2}
    >
      <autoroutingphase
        name="BUSES"
        phaseIndex={0}
        autorouter="bus_lanes"
        connections={[
          "N026_S0SDQ0",
          "N027_S0SDQ1",
          "N038_S0SDQ2",
          "N049_S0SDQ3",
          "N052_S0SDQ4",
          "N053_S0SDQ5",
          "N054_S0SDQ6",
          "N055_S0SDQ7",
          "N058_S0SDQM0",
          "N062_S0SDQS0_N",
          "N063_S0SDQS0_P",
          "N028_S0SDQ10",
          "N029_S0SDQ11",
          "N030_S0SDQ12",
          "N031_S0SDQ13",
          "N032_S0SDQ14",
          "N033_S0SDQ15",
          "N056_S0SDQ8",
          "N057_S0SDQ9",
          "N059_S0SDQM1",
          "N064_S0SDQS1_N",
          "N065_S0SDQS1_P",
          ".U2 > .pin40",
          ".U2 > .pin46",
          "DDR_clock_controller_R3",
          "DDR_clock_controller_R4",
          ".U2 > .pin23",
          ".U2 > .pin16",
          ".U2 > .pin34",
          ".U2 > .pin10",
          ".U2 > .pin22",
          ".U2 > .pin5",
          ".U2 > .pin4",
          ".U2 > .pin28",
          ".U2 > .pin17",
          ".U2 > .pin24",
          ".U2 > .pin15",
          ".U2 > .pin18",
          ".U2 > .pin9",
          ".U2 > .pin12",
          ".U2 > .pin3",
          ".U2 > .pin11",
          ".U2 > .pin30",
          ".U2 > .pin21",
          ".U2 > .pin29",
          ".U2 > .pin41",
          ".U2 > .pin38",
          ".U2 > .pin44",
          ".U2 > .pin36",
          ".U2 > .pin37",
          ".U2 > .pin43",
          ".U2 > .pin49",
          ".U2 > .pin47",
          ".U2 > .pin35",
          "N034_S0SDQ16",
          "N035_S0SDQ17",
          "N036_S0SDQ18",
          "N037_S0SDQ19",
          "N039_S0SDQ20",
          "N040_S0SDQ21",
          "N041_S0SDQ22",
          "N042_S0SDQ23",
          "N060_S0SDQM2",
          "N066_S0SDQS2_N",
          "N067_S0SDQS2_P",
          "N043_S0SDQ24",
          "N044_S0SDQ25",
          "N045_S0SDQ26",
          "N046_S0SDQ27",
          "N047_S0SDQ28",
          "N048_S0SDQ29",
          "N050_S0SDQ30",
          "N051_S0SDQ31",
          "N061_S0SDQM3",
          "N068_S0SDQS3_N",
          "N069_S0SDQS3_P",
        ]}
      />
      <autoroutingphase name="REMAINING" autorouter="auto_local" />
      <fanout
        name="U2_FANOUT"
        pcbX={-16}
        pcbY={-18.25}
        autorouter="fanout"
        fanoutRoutingLayers={["top", "inner2", "inner3", "bottom"]}
      >
        <NativePart part={{ ...source.parts[0], x: 0, y: 0 }} />
      </fanout>
      <fanout
        name="U3_FANOUT"
        pcbX={-18}
        pcbY={-4.25}
        autorouter="fanout"
        fanoutRoutingLayers={["top", "inner2", "inner3", "bottom"]}
      >
        <NativePart part={{ ...source.parts[1], x: 0, y: 0 }} />
      </fanout>
      <fanout
        name="U1_FANOUT"
        pcbX={-0.05000000000001137}
        pcbY={-3.4000000000000057}
        autorouter="fanout"
        fanoutRoutingLayers={["top", "inner2", "inner3", "bottom"]}
      >
        <NativePart part={{ ...source.parts[2], x: 0, y: 0 }} />
      </fanout>
      <NativePart part={source.parts[3]} />
      <NativePart part={source.parts[4]} />
      <NativePart part={source.parts[5]} />
      <NativePart part={source.parts[6]} />
      <net
        name="N000_S0SA0"
        connectsTo={[".U2 > .pin23", ".U3 > .pin23", ".U1 > .pin237"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N001_S0SA1"
        connectsTo={[".U2 > .pin16", ".U3 > .pin16", ".U1 > .pin220"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N002_S0SA10"
        connectsTo={[".U2 > .pin34", ".U3 > .pin34", ".U1 > .pin219"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N003_S0SA11"
        connectsTo={[".U2 > .pin10", ".U3 > .pin10", ".U1 > .pin222"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N004_S0SA12"
        connectsTo={[".U2 > .pin22", ".U3 > .pin22", ".U1 > .pin235"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N005_S0SA13"
        connectsTo={[".U2 > .pin5", ".U3 > .pin5", ".U1 > .pin273"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N006_S0SA14"
        connectsTo={[".U2 > .pin4", ".U3 > .pin4", ".U1 > .pin218"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N007_S0SA15"
        connectsTo={[".U2 > .pin28", ".U3 > .pin28", ".U1 > .pin221"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N008_S0SA2"
        connectsTo={[".U2 > .pin17", ".U3 > .pin17", ".U1 > .pin236"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N009_S0SA3"
        connectsTo={[".U2 > .pin24", ".U3 > .pin24", ".U1 > .pin248"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N010_S0SA4"
        connectsTo={[".U2 > .pin15", ".U3 > .pin15", ".U1 > .pin249"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N011_S0SA5"
        connectsTo={[".U2 > .pin18", ".U3 > .pin18", ".U1 > .pin217"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N012_S0SA6"
        connectsTo={[".U2 > .pin9", ".U3 > .pin9", ".U1 > .pin199"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N013_S0SA7"
        connectsTo={[".U2 > .pin12", ".U3 > .pin12", ".U1 > .pin216"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N014_S0SA8"
        connectsTo={[".U2 > .pin3", ".U3 > .pin3", ".U1 > .pin197"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N015_S0SA9"
        connectsTo={[".U2 > .pin11", ".U3 > .pin11", ".U1 > .pin215"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N016_S0SBA0"
        connectsTo={[".U2 > .pin30", ".U3 > .pin30", ".U1 > .pin272"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N017_S0SBA1"
        connectsTo={[".U2 > .pin21", ".U3 > .pin21", ".U1 > .pin207"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N018_S0SBA2"
        connectsTo={[".U2 > .pin29", ".U3 > .pin29", ".U1 > .pin244"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N019_S0SCAS"
        connectsTo={[".U2 > .pin41", ".U3 > .pin41", ".U1 > .pin284"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N020_S0SCKE0"
        connectsTo={[".U2 > .pin38", ".U3 > .pin38", ".U1 > .pin202"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N021_S0SCKE1"
        connectsTo={[".U2 > .pin44", ".U3 > .pin44", ".U1 > .pin245"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N022_S0SCK_N"
        connectsTo={[
          ".U2 > .pin40",
          ".U3 > .pin40",
          ".R2 > .pin2",
          ".R4 > .pin2",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N023_S0SCK_P"
        connectsTo={[
          ".U2 > .pin46",
          ".U3 > .pin46",
          ".R2 > .pin1",
          ".R3 > .pin2",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N024_S0SCS0"
        connectsTo={[".U2 > .pin36", ".U3 > .pin36", ".U1 > .pin232"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N025_S0SCS1"
        connectsTo={[".U2 > .pin37", ".U3 > .pin37", ".U1 > .pin234"]}
        nominalTraceWidth={0.127}
      />
      <trace
        name="N026_S0SDQ0"
        from=".U2 > .pin68"
        to=".U1 > .pin204"
        thickness={0.127}
      />
      <trace
        name="N027_S0SDQ1"
        from=".U2 > .pin60"
        to=".U1 > .pin165"
        thickness={0.127}
      />
      <trace
        name="N028_S0SDQ10"
        from=".U2 > .pin91"
        to=".U1 > .pin171"
        thickness={0.127}
      />
      <trace
        name="N029_S0SDQ11"
        from=".U2 > .pin80"
        to=".U1 > .pin190"
        thickness={0.127}
      />
      <trace
        name="N030_S0SDQ12"
        from=".U2 > .pin99"
        to=".U1 > .pin205"
        thickness={0.127}
      />
      <trace
        name="N031_S0SDQ13"
        from=".U2 > .pin88"
        to=".U1 > .pin188"
        thickness={0.127}
      />
      <trace
        name="N032_S0SDQ14"
        from=".U2 > .pin87"
        to=".U1 > .pin169"
        thickness={0.127}
      />
      <trace
        name="N033_S0SDQ15"
        from=".U2 > .pin100"
        to=".U1 > .pin187"
        thickness={0.127}
      />
      <trace
        name="N034_S0SDQ16"
        from=".U3 > .pin68"
        to=".U1 > .pin198"
        thickness={0.127}
      />
      <trace
        name="N035_S0SDQ17"
        from=".U3 > .pin51"
        to=".U1 > .pin181"
        thickness={0.127}
      />
      <trace
        name="N036_S0SDQ18"
        from=".U3 > .pin52"
        to=".U1 > .pin180"
        thickness={0.127}
      />
      <trace
        name="N037_S0SDQ19"
        from=".U3 > .pin67"
        to=".U1 > .pin164"
        thickness={0.127}
      />
      <trace
        name="N038_S0SDQ2"
        from=".U2 > .pin70"
        to=".U1 > .pin201"
        thickness={0.127}
      />
      <trace
        name="N039_S0SDQ20"
        from=".U3 > .pin53"
        to=".U1 > .pin162"
        thickness={0.127}
      />
      <trace
        name="N040_S0SDQ21"
        from=".U3 > .pin70"
        to=".U1 > .pin177"
        thickness={0.127}
      />
      <trace
        name="N041_S0SDQ22"
        from=".U3 > .pin75"
        to=".U1 > .pin176"
        thickness={0.127}
      />
      <trace
        name="N042_S0SDQ23"
        from=".U3 > .pin60"
        to=".U1 > .pin196"
        thickness={0.127}
      />
      <trace
        name="N043_S0SDQ24"
        from=".U3 > .pin98"
        to=".U1 > .pin230"
        thickness={0.127}
      />
      <trace
        name="N044_S0SDQ25"
        from=".U3 > .pin85"
        to=".U1 > .pin214"
        thickness={0.127}
      />
      <trace
        name="N045_S0SDQ26"
        from=".U3 > .pin80"
        to=".U1 > .pin213"
        thickness={0.127}
      />
      <trace
        name="N046_S0SDQ27"
        from=".U3 > .pin91"
        to=".U1 > .pin228"
        thickness={0.127}
      />
      <trace
        name="N047_S0SDQ28"
        from=".U3 > .pin99"
        to=".U1 > .pin256"
        thickness={0.127}
      />
      <trace
        name="N048_S0SDQ29"
        from=".U3 > .pin87"
        to=".U1 > .pin269"
        thickness={0.127}
      />
      <trace
        name="N049_S0SDQ3"
        from=".U2 > .pin52"
        to=".U1 > .pin167"
        thickness={0.127}
      />
      <trace
        name="N050_S0SDQ30"
        from=".U3 > .pin100"
        to=".U1 > .pin270"
        thickness={0.127}
      />
      <trace
        name="N051_S0SDQ31"
        from=".U3 > .pin88"
        to=".U1 > .pin283"
        thickness={0.127}
      />
      <trace
        name="N052_S0SDQ4"
        from=".U2 > .pin75"
        to=".U1 > .pin183"
        thickness={0.127}
      />
      <trace
        name="N053_S0SDQ5"
        from=".U2 > .pin53"
        to=".U1 > .pin166"
        thickness={0.127}
      />
      <trace
        name="N054_S0SDQ6"
        from=".U2 > .pin51"
        to=".U1 > .pin168"
        thickness={0.127}
      />
      <trace
        name="N055_S0SDQ7"
        from=".U2 > .pin67"
        to=".U1 > .pin186"
        thickness={0.127}
      />
      <trace
        name="N056_S0SDQ8"
        from=".U2 > .pin98"
        to=".U1 > .pin208"
        thickness={0.127}
      />
      <trace
        name="N057_S0SDQ9"
        from=".U2 > .pin85"
        to=".U1 > .pin191"
        thickness={0.127}
      />
      <trace
        name="N058_S0SDQM0"
        from=".U2 > .pin74"
        to=".U1 > .pin184"
        thickness={0.127}
      />
      <trace
        name="N059_S0SDQM1"
        from=".U2 > .pin81"
        to=".U1 > .pin206"
        thickness={0.127}
      />
      <trace
        name="N060_S0SDQM2"
        from=".U3 > .pin74"
        to=".U1 > .pin178"
        thickness={0.127}
      />
      <trace
        name="N061_S0SDQM3"
        from=".U3 > .pin81"
        to=".U1 > .pin257"
        thickness={0.127}
      />
      <trace
        name="N062_S0SDQS0_N"
        from=".U2 > .pin59"
        to=".U1 > .pin185"
        thickness={0.127}
      />
      <trace
        name="N063_S0SDQS0_P"
        from=".U2 > .pin69"
        to=".U1 > .pin203"
        thickness={0.127}
      />
      <trace
        name="N064_S0SDQS1_N"
        from=".U2 > .pin92"
        to=".U1 > .pin189"
        thickness={0.127}
      />
      <trace
        name="N065_S0SDQS1_P"
        from=".U2 > .pin86"
        to=".U1 > .pin170"
        thickness={0.127}
      />
      <trace
        name="N066_S0SDQS2_N"
        from=".U3 > .pin59"
        to=".U1 > .pin163"
        thickness={0.127}
      />
      <trace
        name="N067_S0SDQS2_P"
        from=".U3 > .pin69"
        to=".U1 > .pin179"
        thickness={0.127}
      />
      <trace
        name="N068_S0SDQS3_N"
        from=".U3 > .pin92"
        to=".U1 > .pin229"
        thickness={0.127}
      />
      <trace
        name="N069_S0SDQS3_P"
        from=".U3 > .pin86"
        to=".U1 > .pin243"
        thickness={0.127}
      />
      <net
        name="N070_S0SODT0"
        connectsTo={[".U2 > .pin43", ".U3 > .pin43", ".U1 > .pin231"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N071_S0SODT1"
        connectsTo={[".U2 > .pin49", ".U3 > .pin49", ".U1 > .pin258"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N072_S0SRAS"
        connectsTo={[".U2 > .pin47", ".U3 > .pin47", ".U1 > .pin259"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N073_S0SRST"
        connectsTo={[
          ".U2 > .pin6",
          ".U3 > .pin6",
          ".U1 > .pin292",
          ".R1 > .pin2",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="N074_S0SWE"
        connectsTo={[".U2 > .pin35", ".U3 > .pin35", ".U1 > .pin271"]}
        nominalTraceWidth={0.127}
      />
      <trace
        name="DDR_clock_controller_R3"
        from=".U1 > .pin182"
        to=".R3 > .pin1"
        thickness={0.127}
      />
      <trace
        name="DDR_clock_controller_R4"
        from=".U1 > .pin200"
        to=".R4 > .pin1"
        thickness={0.127}
      />
      <bus
        name="U2_byte0"
        connections={[
          "N026_S0SDQ0",
          "N027_S0SDQ1",
          "N038_S0SDQ2",
          "N049_S0SDQ3",
          "N052_S0SDQ4",
          "N053_S0SDQ5",
          "N054_S0SDQ6",
          "N055_S0SDQ7",
          "N058_S0SDQM0",
          "N062_S0SDQS0_N",
          "N063_S0SDQS0_P",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner3", "bottom"]}
      />
      <bus
        name="U2_byte1"
        connections={[
          "N028_S0SDQ10",
          "N029_S0SDQ11",
          "N030_S0SDQ12",
          "N031_S0SDQ13",
          "N032_S0SDQ14",
          "N033_S0SDQ15",
          "N056_S0SDQ8",
          "N057_S0SDQ9",
          "N059_S0SDQM1",
          "N064_S0SDQS1_N",
          "N065_S0SDQS1_P",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner3", "bottom"]}
      />
      <bus
        name="U2_clock"
        connections={[
          ".U2 > .pin40",
          ".U2 > .pin46",
          "DDR_clock_controller_R3",
          "DDR_clock_controller_R4",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner3", "bottom"]}
      />
      <bus
        name="U2_address_command"
        connections={[
          ".U2 > .pin23",
          ".U2 > .pin16",
          ".U2 > .pin34",
          ".U2 > .pin10",
          ".U2 > .pin22",
          ".U2 > .pin5",
          ".U2 > .pin4",
          ".U2 > .pin28",
          ".U2 > .pin17",
          ".U2 > .pin24",
          ".U2 > .pin15",
          ".U2 > .pin18",
          ".U2 > .pin9",
          ".U2 > .pin12",
          ".U2 > .pin3",
          ".U2 > .pin11",
          ".U2 > .pin30",
          ".U2 > .pin21",
          ".U2 > .pin29",
          ".U2 > .pin41",
          ".U2 > .pin38",
          ".U2 > .pin44",
          ".U2 > .pin36",
          ".U2 > .pin37",
          ".U2 > .pin43",
          ".U2 > .pin49",
          ".U2 > .pin47",
          ".U2 > .pin35",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner3", "bottom"]}
      />
      <bus
        name="U3_byte0"
        connections={[
          "N034_S0SDQ16",
          "N035_S0SDQ17",
          "N036_S0SDQ18",
          "N037_S0SDQ19",
          "N039_S0SDQ20",
          "N040_S0SDQ21",
          "N041_S0SDQ22",
          "N042_S0SDQ23",
          "N060_S0SDQM2",
          "N066_S0SDQS2_N",
          "N067_S0SDQS2_P",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner3", "bottom"]}
      />
      <bus
        name="U3_byte1"
        connections={[
          "N043_S0SDQ24",
          "N044_S0SDQ25",
          "N045_S0SDQ26",
          "N046_S0SDQ27",
          "N047_S0SDQ28",
          "N048_S0SDQ29",
          "N050_S0SDQ30",
          "N051_S0SDQ31",
          "N061_S0SDQM3",
          "N068_S0SDQS3_N",
          "N069_S0SDQS3_P",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner3", "bottom"]}
      />
      <differentialpair
        name="U2_DQS0"
        positiveConnection="N063_S0SDQS0_P"
        negativeConnection="N062_S0SDQS0_N"
      />
      <differentialpair
        name="U2_DQS1"
        positiveConnection="N065_S0SDQS1_P"
        negativeConnection="N064_S0SDQS1_N"
      />
      <differentialpair
        name="U2_clock"
        positiveConnection=".U2 > .pin46"
        negativeConnection=".U2 > .pin40"
      />
      <differentialpair
        name="U3_DQS0"
        positiveConnection="N067_S0SDQS2_P"
        negativeConnection="N066_S0SDQS2_N"
      />
      <differentialpair
        name="U3_DQS1"
        positiveConnection="N069_S0SDQS3_P"
        negativeConnection="N068_S0SDQS3_N"
      />
    </board>
  )
}
