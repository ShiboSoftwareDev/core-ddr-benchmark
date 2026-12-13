import type { ReactElement } from "react"
import { loadNativeSource } from "./load-native-source"
import { NativePart } from "../circuits/native-part"

const source = loadNativeSource("imx6")

/** Original PCB geometry in board-world mm: +X right, +Y up, +Z above.
 * Bus Lanes coordinates native fanouts; no copper or via sites are supplied. */
export default function Circuit(): ReactElement {
  return (
    <board
      title="i.MX6 Demo Board"
      width={80}
      height={70}
      layers={6}
      schematicDisabled
      autorouter="auto_local"
      isViaInPadAllowed={false}
      minTraceWidth={0.12}
      minTraceToPadEdgeClearance={0.119}
      minViaEdgeToPadEdgeClearance={0.119}
      minViaPadDiameter={0.4}
      minViaHoleDiameter={0.2}
    >
      <autoroutingphase
        name="BUSES"
        phaseIndex={0}
        autorouter="bus_lanes"
        connections={[
          "DDR_000_U9_PATH",
          "DDR_001",
          "DDR_002",
          "DDR_003",
          "DDR_004",
          "DDR_005",
          "DDR_006",
          "DDR_007",
          "DDR_008",
          "DDR_009",
          "DDR_010",
          "DDR_011",
          "DDR_012",
          "DDR_013",
          "DDR_014",
          "DDR_015",
          "DDR_016",
          "DDR_017",
          "DDR_018",
          "DDR_019_U9_PATH",
          "DDR_020_U9_PATH",
          "DDR_023",
          "DDR_024",
          "DDR_025",
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
          "DDR_022_U9_PATH",
          "DDR_021_U9_PATH",
          "DDR_030",
          "DDR_040",
          "DDR_043",
          "DDR_039",
          "DDR_031",
          "DDR_041",
          "DDR_042",
          "DDR_038",
          "DDR_046",
          "DDR_049_U9_PATH",
          "DDR_048_U9_PATH",
          "DDR_044_U9_PATH",
          "DDR_045",
          "DDR_032",
          "DDR_033",
          "DDR_034",
          "DDR_035",
          "DDR_036",
          "DDR_037",
          "DDR_047",
          "DDR_051_U9_PATH",
          "DDR_050_U9_PATH",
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
      <net
        name="DDR_000"
        connectsTo={[".TP28 > .pin1", ".U7 > .pin175", ".U9 > .pin75"]}
        nominalTraceWidth={0.12}
      />
      <trace
        name="DDR_001"
        from=".U7 > .pin121"
        to=".U9 > .pin82"
        thickness={0.12}
      />
      <trace
        name="DDR_002"
        from=".U7 > .pin191"
        to=".U9 > .pin64"
        thickness={0.12}
      />
      <trace
        name="DDR_003"
        from=".U7 > .pin156"
        to=".U9 > .pin88"
        thickness={0.12}
      />
      <trace
        name="DDR_004"
        from=".U7 > .pin174"
        to=".U9 > .pin76"
        thickness={0.12}
      />
      <trace
        name="DDR_005"
        from=".U7 > .pin122"
        to=".U9 > .pin93"
        thickness={0.12}
      />
      <trace
        name="DDR_006"
        from=".U7 > .pin103"
        to=".U9 > .pin94"
        thickness={0.12}
      />
      <trace
        name="DDR_007"
        from=".U7 > .pin158"
        to=".U9 > .pin70"
        thickness={0.12}
      />
      <trace
        name="DDR_008"
        from=".U7 > .pin154"
        to=".U9 > .pin81"
        thickness={0.12}
      />
      <trace
        name="DDR_009"
        from=".U7 > .pin189"
        to=".U9 > .pin74"
        thickness={0.12}
      />
      <trace
        name="DDR_010"
        from=".U7 > .pin157"
        to=".U9 > .pin83"
        thickness={0.12}
      />
      <trace
        name="DDR_011"
        from=".U7 > .pin171"
        to=".U9 > .pin80"
        thickness={0.12}
      />
      <trace
        name="DDR_012"
        from=".U7 > .pin104"
        to=".U9 > .pin89"
        thickness={0.12}
      />
      <trace
        name="DDR_013"
        from=".U7 > .pin123"
        to=".U9 > .pin86"
        thickness={0.12}
      />
      <trace
        name="DDR_014"
        from=".U7 > .pin140"
        to=".U9 > .pin95"
        thickness={0.12}
      />
      <trace
        name="DDR_015"
        from=".U7 > .pin172"
        to=".U9 > .pin87"
        thickness={0.12}
      />
      <trace
        name="DDR_016"
        from=".U7 > .pin188"
        to=".U9 > .pin68"
        thickness={0.12}
      />
      <trace
        name="DDR_017"
        from=".U7 > .pin120"
        to=".U9 > .pin77"
        thickness={0.12}
      />
      <trace
        name="DDR_018"
        from=".U7 > .pin155"
        to=".U9 > .pin69"
        thickness={0.12}
      />
      <net
        name="DDR_019"
        connectsTo={[".R45 > .pin1", ".U7 > .pin190", ".U9 > .pin60"]}
        nominalTraceWidth={0.12}
      />
      <net
        name="DDR_020"
        connectsTo={[".R44 > .pin1", ".U7 > .pin139", ".U9 > .pin54"]}
        nominalTraceWidth={0.12}
      />
      <net
        name="DDR_021"
        connectsTo={[
          ".R48 > .pin2",
          ".TP32 > .pin1",
          ".U7 > .pin223",
          ".U9 > .pin58",
        ]}
        nominalTraceWidth={0.12}
      />
      <net
        name="DDR_022"
        connectsTo={[
          ".R48 > .pin1",
          ".TP26 > .pin1",
          ".U7 > .pin222",
          ".U9 > .pin52",
        ]}
        nominalTraceWidth={0.12}
      />
      <trace
        name="DDR_023"
        from=".U7 > .pin205"
        to=".U9 > .pin55"
        thickness={0.12}
      />
      <trace
        name="DDR_024"
        from=".U7 > .pin86"
        to=".U9 > .pin49"
        thickness={0.12}
      />
      <trace
        name="DDR_025"
        from=".U7 > .pin138"
        to=".U9 > .pin57"
        thickness={0.12}
      />
      <trace
        name="DDR_026"
        from=".U7 > .pin206"
        to=".U9 > .pin62"
        thickness={0.12}
      />
      <trace
        name="DDR_027"
        from=".U7 > .pin124"
        to=".U9 > .pin61"
        thickness={0.12}
      />
      <trace
        name="DDR_028"
        from=".U7 > .pin192"
        to=".U9 > .pin51"
        thickness={0.12}
      />
      <trace
        name="DDR_029"
        from=".U7 > .pin137"
        to=".U9 > .pin63"
        thickness={0.12}
      />
      <trace
        name="DDR_030"
        from=".U7 > .pin259"
        to=".U9 > .pin27"
        thickness={0.12}
      />
      <trace
        name="DDR_031"
        from=".U7 > .pin278"
        to=".U9 > .pin45"
        thickness={0.12}
      />
      <trace
        name="DDR_032"
        from=".U7 > .pin277"
        to=".U9 > .pin17"
        thickness={0.12}
      />
      <trace
        name="DDR_033"
        from=".U7 > .pin224"
        to=".U9 > .pin14"
        thickness={0.12}
      />
      <trace
        name="DDR_034"
        from=".U7 > .pin226"
        to=".U9 > .pin4"
        thickness={0.12}
      />
      <trace
        name="DDR_035"
        from=".U7 > .pin242"
        to=".U9 > .pin2"
        thickness={0.12}
      />
      <trace
        name="DDR_036"
        from=".U7 > .pin240"
        to=".U9 > .pin11"
        thickness={0.12}
      />
      <trace
        name="DDR_037"
        from=".U7 > .pin275"
        to=".U9 > .pin3"
        thickness={0.12}
      />
      <trace
        name="DDR_038"
        from=".U7 > .pin261"
        to=".U9 > .pin46"
        thickness={0.12}
      />
      <trace
        name="DDR_039"
        from=".U7 > .pin279"
        to=".U9 > .pin35"
        thickness={0.12}
      />
      <trace
        name="DDR_040"
        from=".U7 > .pin280"
        to=".U9 > .pin34"
        thickness={0.12}
      />
      <trace
        name="DDR_041"
        from=".U7 > .pin263"
        to=".U9 > .pin47"
        thickness={0.12}
      />
      <trace
        name="DDR_042"
        from=".U7 > .pin260"
        to=".U9 > .pin38"
        thickness={0.12}
      />
      <trace
        name="DDR_043"
        from=".U7 > .pin276"
        to=".U9 > .pin32"
        thickness={0.12}
      />
      <net
        name="DDR_044"
        connectsTo={[".TP27 > .pin1", ".U7 > .pin274", ".U9 > .pin22"]}
        nominalTraceWidth={0.12}
      />
      <trace
        name="DDR_045"
        from=".U7 > .pin239"
        to=".U9 > .pin15"
        thickness={0.12}
      />
      <trace
        name="DDR_046"
        from=".U7 > .pin262"
        to=".U9 > .pin28"
        thickness={0.12}
      />
      <trace
        name="DDR_047"
        from=".U7 > .pin258"
        to=".U9 > .pin21"
        thickness={0.12}
      />
      <net
        name="DDR_048"
        connectsTo={[".C103 > .pin2", ".U7 > .pin228", ".U9 > .pin39"]}
        nominalTraceWidth={0.12}
      />
      <net
        name="DDR_049"
        connectsTo={[".C103 > .pin1", ".U7 > .pin227", ".U9 > .pin33"]}
        nominalTraceWidth={0.12}
      />
      <net
        name="DDR_050"
        connectsTo={[".C104 > .pin2", ".U7 > .pin257", ".U9 > .pin10"]}
        nominalTraceWidth={0.12}
      />
      <net
        name="DDR_051"
        connectsTo={[".C104 > .pin1", ".U7 > .pin256", ".U9 > .pin16"]}
        nominalTraceWidth={0.12}
      />
      <net
        name="DDR_052"
        connectsTo={[".R43 > .pin1", ".U7 > .pin106", ".U9 > .pin92"]}
        nominalTraceWidth={0.12}
      />
      <bus
        name="U9_address_command"
        connections={[
          "DDR_000_U9_PATH",
          "DDR_001",
          "DDR_002",
          "DDR_003",
          "DDR_004",
          "DDR_005",
          "DDR_006",
          "DDR_007",
          "DDR_008",
          "DDR_009",
          "DDR_010",
          "DDR_011",
          "DDR_012",
          "DDR_013",
          "DDR_014",
          "DDR_015",
          "DDR_016",
          "DDR_017",
          "DDR_018",
          "DDR_019_U9_PATH",
          "DDR_020_U9_PATH",
          "DDR_023",
          "DDR_024",
          "DDR_025",
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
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
        name="U9_clock__NXP_"
        connections={["DDR_022_U9_PATH", "DDR_021_U9_PATH"]}
        routingPhaseIndex={0}
        pcbAllowedLayers={[
          "top",
          "inner1",
          "inner2",
          "inner3",
          "inner4",
          "bottom",
        ]}
        maxLength={50.8}
        maxLengthSkew={0.127}
      />
      <bus
        name="U9_byte0_spread__NXP_"
        connections={[
          "DDR_030",
          "DDR_040",
          "DDR_043",
          "DDR_039",
          "DDR_031",
          "DDR_041",
          "DDR_042",
          "DDR_038",
          "DDR_046",
          "DDR_049_U9_PATH",
          "DDR_048_U9_PATH",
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
        maxLengthSkew={0.635}
      />
      <bus
        name="U9_byte1_spread__NXP_"
        connections={[
          "DDR_044_U9_PATH",
          "DDR_045",
          "DDR_032",
          "DDR_033",
          "DDR_034",
          "DDR_035",
          "DDR_036",
          "DDR_037",
          "DDR_047",
          "DDR_051_U9_PATH",
          "DDR_050_U9_PATH",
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
        maxLengthSkew={0.635}
      />
      <bus
        name="U9_address_command_spread__NXP_"
        connections={[
          "DDR_000_U9_PATH",
          "DDR_001",
          "DDR_002",
          "DDR_003",
          "DDR_004",
          "DDR_005",
          "DDR_006",
          "DDR_007",
          "DDR_008",
          "DDR_009",
          "DDR_010",
          "DDR_011",
          "DDR_012",
          "DDR_013",
          "DDR_014",
          "DDR_015",
          "DDR_016",
          "DDR_017",
          "DDR_018",
          "DDR_025",
          "DDR_028",
          "DDR_029",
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
        maxLengthSkew={0.635}
      />
      <bus
        name="U9_control_spread__NXP_"
        connections={[
          "DDR_019_U9_PATH",
          "DDR_020_U9_PATH",
          "DDR_023",
          "DDR_024",
          "DDR_026",
          "DDR_027",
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
        maxLengthSkew={1.27}
      />
      <trace
        name="DDR_049_U9_PATH"
        from=".U7 > .pin227"
        to=".U9 > .pin33"
        thickness={0.12}
      />
      <trace
        name="DDR_048_U9_PATH"
        from=".U7 > .pin228"
        to=".U9 > .pin39"
        thickness={0.12}
      />
      <trace
        name="DDR_051_U9_PATH"
        from=".U7 > .pin256"
        to=".U9 > .pin16"
        thickness={0.12}
      />
      <trace
        name="DDR_050_U9_PATH"
        from=".U7 > .pin257"
        to=".U9 > .pin10"
        thickness={0.12}
      />
      <trace
        name="DDR_022_U9_PATH"
        from=".U7 > .pin222"
        to=".U9 > .pin52"
        thickness={0.12}
      />
      <trace
        name="DDR_021_U9_PATH"
        from=".U7 > .pin223"
        to=".U9 > .pin58"
        thickness={0.12}
      />
      <trace
        name="DDR_000_U9_PATH"
        from=".U7 > .pin175"
        to=".U9 > .pin75"
        thickness={0.12}
      />
      <trace
        name="DDR_019_U9_PATH"
        from=".U7 > .pin190"
        to=".U9 > .pin60"
        thickness={0.12}
      />
      <trace
        name="DDR_020_U9_PATH"
        from=".U7 > .pin139"
        to=".U9 > .pin54"
        thickness={0.12}
      />
      <trace
        name="DDR_044_U9_PATH"
        from=".U7 > .pin274"
        to=".U9 > .pin22"
        thickness={0.12}
      />
      <differentialpair
        pcbTraceGap={0.119}
        maxUncoupledLength={7.5}
        name="U9_DQS0"
        positiveConnection="DDR_049_U9_PATH"
        negativeConnection="DDR_048_U9_PATH"
        maxLengthSkew={0.254}
      />
      <differentialpair
        pcbTraceGap={0.119}
        maxUncoupledLength={7.5}
        name="U9_DQS1"
        positiveConnection="DDR_051_U9_PATH"
        negativeConnection="DDR_050_U9_PATH"
        maxLengthSkew={0.254}
      />
      <differentialpair
        pcbTraceGap={0.119}
        maxUncoupledLength={7.5}
        name="U9_clock"
        positiveConnection="DDR_022_U9_PATH"
        negativeConnection="DDR_021_U9_PATH"
        maxLengthSkew={0.127}
      />
    </board>
  )
}
