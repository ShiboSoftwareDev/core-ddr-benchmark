import type { ReactElement } from "react"
import { loadNativeSource } from "./load-native-source"
import { NativePart } from "../circuits/native-part"

const source = loadNativeSource("h616")

/** Original PCB geometry in board-world mm: +X right, +Y up, +Z above.
 * Bus Lanes coordinates native fanouts; no copper or via sites are supplied. */
export default function Circuit(): ReactElement {
  return (
    <board
      title="Allwinner H616 Devboard DDR3"
      width={26.5}
      height={72.49999999999999}
      layers={4}
      schematicDisabled
      autorouter="auto_local"
      isViaInPadAllowed={false}
      minTraceWidth={0.093}
      minTraceToPadEdgeClearance={0.1}
      minViaEdgeToPadEdgeClearance={0.1}
      minViaPadDiameter={0.35}
      minViaHoleDiameter={0.15}
    >
      <autoroutingphase
        name="BUSES"
        phaseIndex={0}
        autorouter="bus_lanes"
        connections={[
          "DDR_000",
          "DDR_001",
          "DDR_008",
          "DDR_009",
          "DDR_010",
          "DDR_011",
          "DDR_012",
          "DDR_013",
          "DDR_043",
          "DDR_046",
          "DDR_047",
          "DDR_002",
          "DDR_003",
          "DDR_004",
          "DDR_005",
          "DDR_006",
          "DDR_007",
          "DDR_014",
          "DDR_015",
          "DDR_042",
          "DDR_044",
          "DDR_045",
          "DDR_038_U2_PATH",
          "DDR_039_U2_PATH",
          "DDR_016",
          "DDR_017",
          "DDR_018",
          "DDR_019",
          "DDR_020",
          "DDR_021",
          "DDR_022",
          "DDR_023",
          "DDR_024",
          "DDR_025",
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
          "DDR_030",
          "DDR_031",
          "DDR_032",
          "DDR_033",
          "DDR_034",
          "DDR_035",
          "DDR_036",
          "DDR_037",
          "DDR_040",
          "DDR_041",
          "DDR_048",
          "DDR_049",
          "DDR_050",
          "DDR_052",
        ]}
      />
      <autoroutingphase name="REMAINING" autorouter="auto_local" />
      <NativePart part={source.parts[0]} />
      <NativePart part={source.parts[1]} />
      <NativePart part={source.parts[2]} />
      <NativePart part={source.parts[3]} />
      <trace
        name="DDR_000"
        from=".U1 > .pin275"
        to=".U2 > .pin27"
        thickness={0.0975}
      />
      <trace
        name="DDR_001"
        from=".U1 > .pin210"
        to=".U2 > .pin34"
        thickness={0.0975}
      />
      <trace
        name="DDR_002"
        from=".U1 > .pin256"
        to=".U2 > .pin17"
        thickness={0.0975}
      />
      <trace
        name="DDR_003"
        from=".U1 > .pin206"
        to=".U2 > .pin14"
        thickness={0.0975}
      />
      <trace
        name="DDR_004"
        from=".U1 > .pin235"
        to=".U2 > .pin4"
        thickness={0.0975}
      />
      <trace
        name="DDR_005"
        from=".U1 > .pin190"
        to=".U2 > .pin2"
        thickness={0.0975}
      />
      <trace
        name="DDR_006"
        from=".U1 > .pin255"
        to=".U2 > .pin11"
        thickness={0.0975}
      />
      <trace
        name="DDR_007"
        from=".U1 > .pin189"
        to=".U2 > .pin3"
        thickness={0.0975}
      />
      <trace
        name="DDR_008"
        from=".U1 > .pin224"
        to=".U2 > .pin32"
        thickness={0.0975}
      />
      <trace
        name="DDR_009"
        from=".U1 > .pin226"
        to=".U2 > .pin35"
        thickness={0.0975}
      />
      <trace
        name="DDR_010"
        from=".U1 > .pin191"
        to=".U2 > .pin45"
        thickness={0.0975}
      />
      <trace
        name="DDR_011"
        from=".U1 > .pin209"
        to=".U2 > .pin47"
        thickness={0.0975}
      />
      <trace
        name="DDR_012"
        from=".U1 > .pin208"
        to=".U2 > .pin38"
        thickness={0.0975}
      />
      <trace
        name="DDR_013"
        from=".U1 > .pin192"
        to=".U2 > .pin46"
        thickness={0.0975}
      />
      <trace
        name="DDR_014"
        from=".U1 > .pin237"
        to=".U2 > .pin22"
        thickness={0.0975}
      />
      <trace
        name="DDR_015"
        from=".U1 > .pin205"
        to=".U2 > .pin15"
        thickness={0.0975}
      />
      <trace
        name="DDR_016"
        from=".U1 > .pin218"
        to=".U2 > .pin75"
        thickness={0.0975}
      />
      <trace
        name="DDR_017"
        from=".U1 > .pin229"
        to=".U2 > .pin82"
        thickness={0.0975}
      />
      <trace
        name="DDR_018"
        from=".U1 > .pin270"
        to=".U2 > .pin64"
        thickness={0.0975}
      />
      <trace
        name="DDR_019"
        from=".U1 > .pin268"
        to=".U2 > .pin88"
        thickness={0.0975}
      />
      <trace
        name="DDR_020"
        from=".U1 > .pin217"
        to=".U2 > .pin76"
        thickness={0.0975}
      />
      <trace
        name="DDR_021"
        from=".U1 > .pin230"
        to=".U2 > .pin93"
        thickness={0.0975}
      />
      <trace
        name="DDR_022"
        from=".U1 > .pin216"
        to=".U2 > .pin94"
        thickness={0.0975}
      />
      <trace
        name="DDR_023"
        from=".U1 > .pin269"
        to=".U2 > .pin70"
        thickness={0.0975}
      />
      <trace
        name="DDR_024"
        from=".U1 > .pin250"
        to=".U2 > .pin81"
        thickness={0.0975}
      />
      <trace
        name="DDR_025"
        from=".U1 > .pin231"
        to=".U2 > .pin74"
        thickness={0.0975}
      />
      <trace
        name="DDR_026"
        from=".U1 > .pin267"
        to=".U2 > .pin83"
        thickness={0.0975}
      />
      <trace
        name="DDR_027"
        from=".U1 > .pin232"
        to=".U2 > .pin80"
        thickness={0.0975}
      />
      <trace
        name="DDR_028"
        from=".U1 > .pin198"
        to=".U2 > .pin89"
        thickness={0.0975}
      />
      <trace
        name="DDR_029"
        from=".U1 > .pin252"
        to=".U2 > .pin86"
        thickness={0.0975}
      />
      <trace
        name="DDR_030"
        from=".U1 > .pin281"
        to=".U2 > .pin95"
        thickness={0.0975}
      />
      <trace
        name="DDR_031"
        from=".U1 > .pin251"
        to=".U2 > .pin87"
        thickness={0.0975}
      />
      <trace
        name="DDR_032"
        from=".U1 > .pin219"
        to=".U2 > .pin68"
        thickness={0.0975}
      />
      <trace
        name="DDR_033"
        from=".U1 > .pin266"
        to=".U2 > .pin77"
        thickness={0.0975}
      />
      <trace
        name="DDR_034"
        from=".U1 > .pin271"
        to=".U2 > .pin69"
        thickness={0.0975}
      />
      <trace
        name="DDR_035"
        from=".U1 > .pin200"
        to=".U2 > .pin57"
        thickness={0.0975}
      />
      <trace
        name="DDR_036"
        from=".U1 > .pin280"
        to=".U2 > .pin60"
        thickness={0.0975}
      />
      <trace
        name="DDR_037"
        from=".U1 > .pin215"
        to=".U2 > .pin54"
        thickness={0.0975}
      />
      <net
        name="DDR_038"
        connectsTo={[
          ".C7 > .pin2",
          ".R4 > .pin2",
          ".U1 > .pin265",
          ".U2 > .pin58",
        ]}
        nominalTraceWidth={0.093}
      />
      <net
        name="DDR_039"
        connectsTo={[
          ".C7 > .pin1",
          ".R4 > .pin1",
          ".U1 > .pin246",
          ".U2 > .pin52",
        ]}
        nominalTraceWidth={0.093}
      />
      <trace
        name="DDR_040"
        from=".U1 > .pin220"
        to=".U2 > .pin62"
        thickness={0.0975}
      />
      <trace
        name="DDR_041"
        from=".U1 > .pin202"
        to=".U2 > .pin61"
        thickness={0.0975}
      />
      <trace
        name="DDR_042"
        from=".U1 > .pin253"
        to=".U2 > .pin21"
        thickness={0.0975}
      />
      <trace
        name="DDR_043"
        from=".U1 > .pin223"
        to=".U2 > .pin28"
        thickness={0.0975}
      />
      <trace
        name="DDR_044"
        from=".U1 > .pin221"
        to=".U2 > .pin10"
        thickness={0.093}
      />
      <trace
        name="DDR_045"
        from=".U1 > .pin222"
        to=".U2 > .pin16"
        thickness={0.093}
      />
      <trace
        name="DDR_046"
        from=".U1 > .pin274"
        to=".U2 > .pin39"
        thickness={0.093}
      />
      <trace
        name="DDR_047"
        from=".U1 > .pin254"
        to=".U2 > .pin33"
        thickness={0.093}
      />
      <trace
        name="DDR_048"
        from=".U1 > .pin203"
        to=".U2 > .pin55"
        thickness={0.0975}
      />
      <trace
        name="DDR_049"
        from=".U1 > .pin204"
        to=".U2 > .pin49"
        thickness={0.0975}
      />
      <trace
        name="DDR_050"
        from=".U1 > .pin248"
        to=".U2 > .pin51"
        thickness={0.0975}
      />
      <trace
        name="DDR_051"
        from=".U1 > .pin272"
        to=".U2 > .pin92"
        thickness={0.0975}
      />
      <trace
        name="DDR_052"
        from=".U1 > .pin283"
        to=".U2 > .pin63"
        thickness={0.0975}
      />
      <bus
        name="U2_byte0"
        maxLengthSkew="200mil"
        connections={[
          "DDR_000",
          "DDR_001",
          "DDR_008",
          "DDR_009",
          "DDR_010",
          "DDR_011",
          "DDR_012",
          "DDR_013",
          "DDR_043",
          "DDR_046",
          "DDR_047",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner1", "inner2", "bottom"]}
      />
      <bus
        name="U2_byte1"
        maxLengthSkew="200mil"
        connections={[
          "DDR_002",
          "DDR_003",
          "DDR_004",
          "DDR_005",
          "DDR_006",
          "DDR_007",
          "DDR_014",
          "DDR_015",
          "DDR_042",
          "DDR_044",
          "DDR_045",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner1", "inner2", "bottom"]}
      />
      <bus
        name="U2_clock"
        connections={["DDR_038_U2_PATH", "DDR_039_U2_PATH"]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner1", "inner2", "bottom"]}
      />
      <bus
        name="U2_address_command"
        connections={[
          "DDR_016",
          "DDR_017",
          "DDR_018",
          "DDR_019",
          "DDR_020",
          "DDR_021",
          "DDR_022",
          "DDR_023",
          "DDR_024",
          "DDR_025",
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
          "DDR_030",
          "DDR_031",
          "DDR_032",
          "DDR_033",
          "DDR_034",
          "DDR_035",
          "DDR_036",
          "DDR_037",
          "DDR_040",
          "DDR_041",
          "DDR_048",
          "DDR_049",
          "DDR_050",
          "DDR_052",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner1", "inner2", "bottom"]}
      />
      {/* Range bounds are conservative targets; legacy source mean rules remain assessed separately. */}
      <bus
        name="ADDR_LEN"
        connections={[
          "DDR_016",
          "DDR_017",
          "DDR_018",
          "DDR_019",
          "DDR_020",
          "DDR_021",
          "DDR_022",
          "DDR_023",
          "DDR_024",
          "DDR_025",
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
          "DDR_030",
          "DDR_031",
        ]}
        maxLengthSkew={6.35}
        routingPhaseIndex={0}
      />
      <bus
        name="L_BYTE_LANE_LEN"
        connections={[
          "DDR_000",
          "DDR_008",
          "DDR_009",
          "DDR_010",
          "DDR_011",
          "DDR_012",
          "DDR_013",
        ]}
        maxLengthSkew={2.54}
        routingPhaseIndex={0}
      />
      <bus
        name="H_BYTE_LANE_LEN"
        connections={[
          "DDR_001",
          "DDR_002",
          "DDR_003",
          "DDR_004",
          "DDR_005",
          "DDR_006",
          "DDR_007",
          "DDR_014",
          "DDR_015",
        ]}
        maxLengthSkew={2.54}
        routingPhaseIndex={0}
      />
      <trace
        name="DDR_039_U2_PATH"
        from=".U1 > .pin246"
        to=".U2 > .pin52"
        thickness={0.093}
      />
      <trace
        name="DDR_038_U2_PATH"
        from=".U1 > .pin265"
        to=".U2 > .pin58"
        thickness={0.093}
      />
      <differentialpair
        name="U2_DQS0"
        pcbTraceGap={0.1}
        maxUncoupledLength={7.5}
        positiveConnection="DDR_047"
        negativeConnection="DDR_046"
      />
      <differentialpair
        name="U2_DQS1"
        pcbTraceGap={0.1}
        maxUncoupledLength={7.5}
        positiveConnection="DDR_045"
        negativeConnection="DDR_044"
      />
      <differentialpair
        name="U2_clock"
        maxLengthSkew="3mil"
        pcbTraceGap={0.1}
        maxUncoupledLength={7.5}
        positiveConnection="DDR_039_U2_PATH"
        negativeConnection="DDR_038_U2_PATH"
      />
    </board>
  )
}
