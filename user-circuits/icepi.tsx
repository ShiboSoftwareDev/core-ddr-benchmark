import type { ReactElement } from "react"
import { loadNativeSource } from "./load-native-source"
import { NativePart } from "../circuits/native-part"

const source = loadNativeSource("icepi")

/** Original PCB geometry in board-world mm: +X right, +Y up, +Z above.
 * Fanout groups translate chip-local positions; no copper or via sites are supplied. */
export default function Circuit(): ReactElement {
  return (
    <board
      title="iCE/Pi CM0 SBC"
      width={85}
      height={55.999999999999986}
      layers={4}
      schematicDisabled
      autorouter="auto_local"
      isViaInPadAllowed={false}
      minTraceWidth={0.124}
      minTraceToPadEdgeClearance={0.1}
      minViaEdgeToPadEdgeClearance={0.1}
      minViaPadDiameter={0.45}
      minViaHoleDiameter={0.2}
    >
      <autoroutingphase
        name="BUSES"
        phaseIndex={0}
        autorouter="bus_lanes"
        connections={[
          "DDR_022",
          "DDR_023",
          "DDR_030",
          "DDR_031",
          "DDR_032",
          "DDR_033",
          "DDR_034",
          "DDR_035",
          "DDR_038",
          "DDR_040",
          "DDR_041",
          "DDR_024",
          "DDR_025",
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
          "DDR_036",
          "DDR_037",
          "DDR_039",
          "DDR_042",
          "DDR_043",
          ".R75 > .pin1",
          ".R75 > .pin2",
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
          "DDR_019",
          "DDR_044",
          "DDR_045",
          "DDR_046",
          "DDR_047",
          "DDR_049",
          "DDR_048",
        ]}
      />
      <autoroutingphase name="REMAINING" autorouter="auto_local" />
      <fanout
        name="U1_FANOUT"
        pcbX={12.099999999999994}
        pcbY={-0.950000000000017}
        autorouter="fanout"
        fanoutRoutingLayers={["top", "inner1", "inner2", "bottom"]}
      >
        <NativePart part={{ ...source.parts[0], x: 0, y: 0 }} />
      </fanout>
      <fanout
        name="U2_FANOUT"
        pcbX={17.330000000000013}
        pcbY={15.419999999999987}
        autorouter="fanout"
        fanoutRoutingLayers={["top", "inner1", "inner2", "bottom"]}
      >
        <NativePart part={{ ...source.parts[1], x: 0, y: 0 }} />
      </fanout>
      <NativePart part={source.parts[2]} />
      <trace
        name="DDR_000"
        from=".U1 > .pin285"
        to=".U2 > .pin75"
        thickness={0.1565}
      />
      <trace
        name="DDR_001"
        from=".U1 > .pin296"
        to=".U2 > .pin82"
        thickness={0.1565}
      />
      <trace
        name="DDR_002"
        from=".U1 > .pin250"
        to=".U2 > .pin64"
        thickness={0.1565}
      />
      <trace
        name="DDR_003"
        from=".U1 > .pin234"
        to=".U2 > .pin88"
        thickness={0.1565}
      />
      <trace
        name="DDR_004"
        from=".U1 > .pin266"
        to=".U2 > .pin76"
        thickness={0.1565}
      />
      <trace
        name="DDR_005"
        from=".U1 > .pin308"
        to=".U2 > .pin93"
        thickness={0.1565}
      />
      <trace
        name="DDR_006"
        from=".U1 > .pin233"
        to=".U2 > .pin94"
        thickness={0.1565}
      />
      <trace
        name="DDR_007"
        from=".U1 > .pin265"
        to=".U2 > .pin70"
        thickness={0.1565}
      />
      <trace
        name="DDR_008"
        from=".U1 > .pin312"
        to=".U2 > .pin81"
        thickness={0.1565}
      />
      <trace
        name="DDR_009"
        from=".U1 > .pin313"
        to=".U2 > .pin74"
        thickness={0.1565}
      />
      <trace
        name="DDR_010"
        from=".U1 > .pin314"
        to=".U2 > .pin83"
        thickness={0.1565}
      />
      <trace
        name="DDR_011"
        from=".U1 > .pin345"
        to=".U2 > .pin80"
        thickness={0.1565}
      />
      <trace
        name="DDR_012"
        from=".U1 > .pin346"
        to=".U2 > .pin89"
        thickness={0.1565}
      />
      <trace
        name="DDR_013"
        from=".U1 > .pin310"
        to=".U2 > .pin86"
        thickness={0.1565}
      />
      <trace
        name="DDR_014"
        from=".U1 > .pin326"
        to=".U2 > .pin95"
        thickness={0.1565}
      />
      <trace
        name="DDR_015"
        from=".U1 > .pin344"
        to=".U2 > .pin87"
        thickness={0.1565}
      />
      <trace
        name="DDR_016"
        from=".U1 > .pin325"
        to=".U2 > .pin68"
        thickness={0.1565}
      />
      <trace
        name="DDR_017"
        from=".U1 > .pin286"
        to=".U2 > .pin77"
        thickness={0.1565}
      />
      <trace
        name="DDR_018"
        from=".U1 > .pin311"
        to=".U2 > .pin69"
        thickness={0.1565}
      />
      <trace
        name="DDR_019"
        from=".U1 > .pin32"
        to=".U2 > .pin60"
        thickness={0.1565}
      />
      <net
        name="DDR_020"
        connectsTo={[".R75 > .pin1", ".U1 > .pin30", ".U2 > .pin52"]}
        nominalTraceWidth={0.124}
      />
      <net
        name="DDR_021"
        connectsTo={[".R75 > .pin2", ".U1 > .pin31", ".U2 > .pin58"]}
        nominalTraceWidth={0.124}
      />
      <trace
        name="DDR_022"
        from=".U1 > .pin287"
        to=".U2 > .pin27"
        thickness={0.1565}
      />
      <trace
        name="DDR_023"
        from=".U1 > .pin251"
        to=".U2 > .pin34"
        thickness={0.1565}
      />
      <trace
        name="DDR_024"
        from=".U1 > .pin149"
        to=".U2 > .pin17"
        thickness={0.1565}
      />
      <trace
        name="DDR_025"
        from=".U1 > .pin217"
        to=".U2 > .pin14"
        thickness={0.1565}
      />
      <trace
        name="DDR_026"
        from=".U1 > .pin164"
        to=".U2 > .pin4"
        thickness={0.1565}
      />
      <trace
        name="DDR_027"
        from=".U1 > .pin200"
        to=".U2 > .pin2"
        thickness={0.1565}
      />
      <trace
        name="DDR_028"
        from=".U1 > .pin148"
        to=".U2 > .pin11"
        thickness={0.1565}
      />
      <trace
        name="DDR_029"
        from=".U1 > .pin199"
        to=".U2 > .pin3"
        thickness={0.1565}
      />
      <trace
        name="DDR_030"
        from=".U1 > .pin297"
        to=".U2 > .pin32"
        thickness={0.1565}
      />
      <trace
        name="DDR_031"
        from=".U1 > .pin235"
        to=".U2 > .pin35"
        thickness={0.1565}
      />
      <trace
        name="DDR_032"
        from=".U1 > .pin298"
        to=".U2 > .pin45"
        thickness={0.1565}
      />
      <trace
        name="DDR_033"
        from=".U1 > .pin252"
        to=".U2 > .pin47"
        thickness={0.1565}
      />
      <trace
        name="DDR_034"
        from=".U1 > .pin299"
        to=".U2 > .pin38"
        thickness={0.1565}
      />
      <trace
        name="DDR_035"
        from=".U1 > .pin267"
        to=".U2 > .pin46"
        thickness={0.1565}
      />
      <trace
        name="DDR_036"
        from=".U1 > .pin166"
        to=".U2 > .pin22"
        thickness={0.1565}
      />
      <trace
        name="DDR_037"
        from=".U1 > .pin219"
        to=".U2 > .pin15"
        thickness={0.1565}
      />
      <trace
        name="DDR_038"
        from=".U1 > .pin218"
        to=".U2 > .pin28"
        thickness={0.1565}
      />
      <trace
        name="DDR_039"
        from=".U1 > .pin131"
        to=".U2 > .pin21"
        thickness={0.1565}
      />
      <trace
        name="DDR_040"
        from=".U1 > .pin268"
        to=".U2 > .pin33"
        thickness={0.124}
      />
      <trace
        name="DDR_041"
        from=".U1 > .pin269"
        to=".U2 > .pin39"
        thickness={0.124}
      />
      <trace
        name="DDR_042"
        from=".U1 > .pin184"
        to=".U2 > .pin16"
        thickness={0.124}
      />
      <trace
        name="DDR_043"
        from=".U1 > .pin165"
        to=".U2 > .pin10"
        thickness={0.124}
      />
      <trace
        name="DDR_044"
        from=".U1 > .pin321"
        to=".U2 > .pin55"
        thickness={0.1565}
      />
      <trace
        name="DDR_045"
        from=".U1 > .pin294"
        to=".U2 > .pin57"
        thickness={0.1565}
      />
      <trace
        name="DDR_046"
        from=".U1 > .pin327"
        to=".U2 > .pin62"
        thickness={0.1565}
      />
      <trace
        name="DDR_047"
        from=".U1 > .pin309"
        to=".U2 > .pin51"
        thickness={0.1565}
      />
      <trace
        name="DDR_048"
        from=".U1 > .pin295"
        to=".U2 > .pin92"
        thickness={0.1565}
      />
      <trace
        name="DDR_049"
        from=".U1 > .pin323"
        to=".U2 > .pin63"
        thickness={0.1565}
      />
      <bus
        name="U2_byte0"
        connections={[
          "DDR_022",
          "DDR_023",
          "DDR_030",
          "DDR_031",
          "DDR_032",
          "DDR_033",
          "DDR_034",
          "DDR_035",
          "DDR_038",
          "DDR_040",
          "DDR_041",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner1", "inner2", "bottom"]}
      />
      <bus
        name="U2_byte1"
        connections={[
          "DDR_024",
          "DDR_025",
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
          "DDR_036",
          "DDR_037",
          "DDR_039",
          "DDR_042",
          "DDR_043",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner1", "inner2", "bottom"]}
      />
      <bus
        name="U2_clock"
        connections={[".R75 > .pin1", ".R75 > .pin2"]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner1", "inner2", "bottom"]}
      />
      <bus
        name="U2_address_command"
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
          "DDR_019",
          "DDR_044",
          "DDR_045",
          "DDR_046",
          "DDR_047",
          "DDR_049",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner1", "inner2", "bottom"]}
      />
      <bus
        name="Saved_length_target_2"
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
          ".R75 > .pin1",
          ".R75 > .pin2",
          "DDR_044",
          "DDR_046",
          "DDR_047",
          "DDR_048",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner1", "inner2", "bottom"]}
        minLength={26.9}
        maxLength={27.1}
      />
      <bus
        name="Saved_length_target_3"
        connections={[
          "DDR_022",
          "DDR_023",
          "DDR_025",
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
          "DDR_030",
          "DDR_032",
          "DDR_034",
          "DDR_037",
          "DDR_038",
          "DDR_039",
          "DDR_040",
          "DDR_041",
          "DDR_042",
          "DDR_043",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner1", "inner2", "bottom"]}
        minLength={20.4}
        maxLength={20.6}
      />
      <differentialpair
        name="U2_DQS0"
        positiveConnection="DDR_040"
        negativeConnection="DDR_041"
        maxLengthSkew={0.254}
      />
      <differentialpair
        name="U2_DQS1"
        positiveConnection="DDR_042"
        negativeConnection="DDR_043"
        maxLengthSkew={0.254}
      />
      <differentialpair
        name="U2_clock"
        positiveConnection=".R75 > .pin1"
        negativeConnection=".R75 > .pin2"
        maxLengthSkew={0.1}
      />
    </board>
  )
}
