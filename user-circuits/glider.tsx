import type { ReactElement } from "react"
import { loadNativeSource } from "./load-native-source"
import { NativePart } from "../circuits/native-part"

const source = loadNativeSource("glider")

/** Original PCB geometry in board-world mm: +X right, +Y up, +Z above.
 * Bus Lanes coordinates native fanouts; no copper or via sites are supplied. */
export default function Circuit(): ReactElement {
  return (
    <board
      title="Glider mainboard"
      width={90}
      height={80}
      layers={4}
      schematicDisabled
      autorouter="auto_local"
      isViaInPadAllowed={false}
      minTraceWidth={0.11}
      minTraceToPadEdgeClearance={0.11}
      minViaEdgeToPadEdgeClearance={0.11}
      minViaPadDiameter={0.45}
      minViaHoleDiameter={0.3}
    >
      <autoroutingphase
        name="BUSES"
        phaseIndex={0}
        autorouter="bus_lanes"
        connections={[
          "DDR_023",
          "DDR_024",
          "DDR_031",
          "DDR_032",
          "DDR_033",
          "DDR_034",
          "DDR_035",
          "DDR_036",
          "DDR_039",
          "DDR_040",
          "DDR_041",
          "DDR_025",
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
          "DDR_030",
          "DDR_037",
          "DDR_038",
          "DDR_045",
          "DDR_046",
          "DDR_047",
          "DDR_020_U12_PATH",
          "DDR_021_U12_PATH",
          "DDR_000",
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
          ".R44 > .pin1",
          "DDR_042",
          "DDR_043",
          "DDR_048",
        ]}
      />
      <autoroutingphase name="REMAINING" autorouter="auto_local" />
      <NativePart part={source.parts[0]} />
      <NativePart part={source.parts[1]} />
      <NativePart part={source.parts[2]} />
      <NativePart part={source.parts[3]} />
      <NativePart part={source.parts[4]} />
      <NativePart part={source.parts[5]} />
      <trace
        name="DDR_000"
        from=".U1 > .pin149"
        to=".U12 > .pin75"
        thickness={0.127}
      />
      <trace
        name="DDR_001"
        from=".U1 > .pin150"
        to=".U12 > .pin82"
        thickness={0.127}
      />
      <trace
        name="DDR_002"
        from=".U1 > .pin102"
        to=".U12 > .pin64"
        thickness={0.127}
      />
      <trace
        name="DDR_003"
        from=".U1 > .pin67"
        to=".U12 > .pin88"
        thickness={0.127}
      />
      <trace
        name="DDR_004"
        from=".U1 > .pin83"
        to=".U12 > .pin76"
        thickness={0.127}
      />
      <trace
        name="DDR_005"
        from=".U1 > .pin86"
        to=".U12 > .pin93"
        thickness={0.127}
      />
      <trace
        name="DDR_006"
        from=".U1 > .pin85"
        to=".U12 > .pin94"
        thickness={0.127}
      />
      <trace
        name="DDR_007"
        from=".U1 > .pin49"
        to=".U12 > .pin81"
        thickness={0.127}
      />
      <trace
        name="DDR_008"
        from=".U1 > .pin164"
        to=".U12 > .pin74"
        thickness={0.127}
      />
      <trace
        name="DDR_009"
        from=".U1 > .pin101"
        to=".U12 > .pin83"
        thickness={0.127}
      />
      <trace
        name="DDR_010"
        from=".U1 > .pin116"
        to=".U12 > .pin80"
        thickness={0.127}
      />
      <trace
        name="DDR_011"
        from=".U1 > .pin115"
        to=".U12 > .pin89"
        thickness={0.127}
      />
      <trace
        name="DDR_012"
        from=".U1 > .pin51"
        to=".U12 > .pin86"
        thickness={0.127}
      />
      <trace
        name="DDR_013"
        from=".U1 > .pin18"
        to=".U12 > .pin95"
        thickness={0.127}
      />
      <trace
        name="DDR_014"
        from=".U1 > .pin2"
        to=".U12 > .pin87"
        thickness={0.127}
      />
      <trace
        name="DDR_015"
        from=".U1 > .pin35"
        to=".U12 > .pin68"
        thickness={0.127}
      />
      <trace
        name="DDR_016"
        from=".U1 > .pin34"
        to=".U12 > .pin77"
        thickness={0.127}
      />
      <trace
        name="DDR_017"
        from=".U1 > .pin17"
        to=".U12 > .pin69"
        thickness={0.127}
      />
      <trace
        name="DDR_018"
        from=".U1 > .pin117"
        to=".U12 > .pin57"
        thickness={0.127}
      />
      <net
        name="DDR_019"
        connectsTo={[".R44 > .pin1", ".U1 > .pin84", ".U12 > .pin60"]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_020"
        connectsTo={[".R100 > .pin1", ".U1 > .pin65", ".U12 > .pin58"]}
        nominalTraceWidth={0.11}
      />
      <net
        name="DDR_021"
        connectsTo={[".R100 > .pin2", ".U1 > .pin66", ".U12 > .pin52"]}
        nominalTraceWidth={0.11}
      />
      <trace
        name="DDR_022"
        from=".R101 > .pin1"
        to=".U12 > .pin62"
        thickness={0.127}
      />
      <trace
        name="DDR_023"
        from=".U1 > .pin146"
        to=".U12 > .pin27"
        thickness={0.127}
      />
      <trace
        name="DDR_024"
        from=".U1 > .pin145"
        to=".U12 > .pin34"
        thickness={0.127}
      />
      <trace
        name="DDR_025"
        from=".U1 > .pin178"
        to=".U12 > .pin17"
        thickness={0.127}
      />
      <trace
        name="DDR_026"
        from=".U1 > .pin177"
        to=".U12 > .pin14"
        thickness={0.127}
      />
      <trace
        name="DDR_027"
        from=".U1 > .pin210"
        to=".U12 > .pin4"
        thickness={0.127}
      />
      <trace
        name="DDR_028"
        from=".U1 > .pin209"
        to=".U12 > .pin2"
        thickness={0.127}
      />
      <trace
        name="DDR_029"
        from=".U1 > .pin226"
        to=".U12 > .pin11"
        thickness={0.127}
      />
      <trace
        name="DDR_030"
        from=".U1 > .pin225"
        to=".U12 > .pin3"
        thickness={0.127}
      />
      <trace
        name="DDR_031"
        from=".U1 > .pin131"
        to=".U12 > .pin32"
        thickness={0.127}
      />
      <trace
        name="DDR_032"
        from=".U1 > .pin129"
        to=".U12 > .pin35"
        thickness={0.127}
      />
      <trace
        name="DDR_033"
        from=".U1 > .pin82"
        to=".U12 > .pin45"
        thickness={0.127}
      />
      <trace
        name="DDR_034"
        from=".U1 > .pin81"
        to=".U12 > .pin47"
        thickness={0.127}
      />
      <trace
        name="DDR_035"
        from=".U1 > .pin99"
        to=".U12 > .pin38"
        thickness={0.127}
      />
      <trace
        name="DDR_036"
        from=".U1 > .pin97"
        to=".U12 > .pin46"
        thickness={0.127}
      />
      <trace
        name="DDR_037"
        from=".U1 > .pin163"
        to=".U12 > .pin22"
        thickness={0.127}
      />
      <trace
        name="DDR_038"
        from=".U1 > .pin161"
        to=".U12 > .pin15"
        thickness={0.127}
      />
      <trace
        name="DDR_039"
        from=".U1 > .pin132"
        to=".U12 > .pin28"
        thickness={0.127}
      />
      <trace
        name="DDR_040"
        from=".U1 > .pin113"
        to=".U12 > .pin39"
        thickness={0.11}
      />
      <trace
        name="DDR_041"
        from=".U1 > .pin114"
        to=".U12 > .pin33"
        thickness={0.11}
      />
      <trace
        name="DDR_042"
        from=".U1 > .pin165"
        to=".U12 > .pin55"
        thickness={0.127}
      />
      <trace
        name="DDR_043"
        from=".U1 > .pin134"
        to=".U12 > .pin51"
        thickness={0.127}
      />
      <net
        name="DDR_044"
        connectsTo={[".R103 > .pin1", ".U1 > .pin68", ".U12 > .pin92"]}
        nominalTraceWidth={0.127}
      />
      <trace
        name="DDR_045"
        from=".U1 > .pin147"
        to=".U12 > .pin21"
        thickness={0.127}
      />
      <trace
        name="DDR_046"
        from=".U1 > .pin193"
        to=".U12 > .pin10"
        thickness={0.11}
      />
      <trace
        name="DDR_047"
        from=".U1 > .pin195"
        to=".U12 > .pin16"
        thickness={0.11}
      />
      <trace
        name="DDR_048"
        from=".U1 > .pin33"
        to=".U12 > .pin63"
        thickness={0.127}
      />
      <bus
        name="U12_byte0"
        connections={[
          "DDR_023",
          "DDR_024",
          "DDR_031",
          "DDR_032",
          "DDR_033",
          "DDR_034",
          "DDR_035",
          "DDR_036",
          "DDR_039",
          "DDR_040",
          "DDR_041",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "bottom"]}
      />
      <bus
        name="U12_byte1"
        connections={[
          "DDR_025",
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
          "DDR_030",
          "DDR_037",
          "DDR_038",
          "DDR_045",
          "DDR_046",
          "DDR_047",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "bottom"]}
      />
      <bus
        name="U12_clock"
        connections={["DDR_020_U12_PATH", "DDR_021_U12_PATH"]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "bottom"]}
      />
      <bus
        name="U12_address_command"
        connections={[
          "DDR_000",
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
          ".R44 > .pin1",
          "DDR_042",
          "DDR_043",
          "DDR_048",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "bottom"]}
      />
      <trace
        name="DDR_021_U12_PATH"
        from=".U1 > .pin66"
        to=".U12 > .pin52"
        thickness={0.11}
      />
      <trace
        name="DDR_020_U12_PATH"
        from=".U1 > .pin65"
        to=".U12 > .pin58"
        thickness={0.11}
      />
      <differentialpair
        name="U12_DQS0"
        pcbTraceGap={0.11}
        maxUncoupledLength={7.5}
        positiveConnection="DDR_041"
        negativeConnection="DDR_040"
        maxLengthSkew={0.254}
      />
      <differentialpair
        name="U12_DQS1"
        pcbTraceGap={0.11}
        maxUncoupledLength={7.5}
        positiveConnection="DDR_047"
        negativeConnection="DDR_046"
        maxLengthSkew={0.254}
      />
      <differentialpair
        name="U12_clock"
        pcbTraceGap={0.11}
        maxUncoupledLength={7.5}
        positiveConnection="DDR_021_U12_PATH"
        negativeConnection="DDR_020_U12_PATH"
        maxLengthSkew={0.254}
      />
    </board>
  )
}
