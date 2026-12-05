import type { ReactElement } from "react"
import { loadNativeSource } from "./load-native-source"
import { NativePart } from "../circuits/native-part"

const source = loadNativeSource("stmp157")

/** Original PCB geometry in board-world mm: +X right, +Y up, +Z above.
 * Fanout groups translate chip-local positions; no copper or via sites are supplied. */
export default function Circuit(): ReactElement {
  return (
    <board
      title="OLIMEX STMP157-OLinuXino-LIME2 rev B1"
      width={83.96000000000001}
      height={59.61}
      layers={8}
      schematicDisabled
      autorouter="auto_local"
      isViaInPadAllowed={false}
      minTraceWidth={0.127}
      minTraceToPadEdgeClearance={0.127}
      minViaEdgeToPadEdgeClearance={0.127}
      minViaPadDiameter={0.327}
      minViaHoleDiameter={0.2}
    >
      <autoroutingphase
        name="BUSES"
        phaseIndex={0}
        autorouter="bus_lanes"
        connections={[
          "DDR_024",
          "DDR_025",
          "DDR_036",
          "DDR_047",
          "DDR_050",
          "DDR_051",
          "DDR_052",
          "DDR_053",
          "DDR_056",
          "DDR_060",
          "DDR_061",
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
          "DDR_030",
          "DDR_031",
          "DDR_054",
          "DDR_055",
          "DDR_057",
          "DDR_062",
          "DDR_063",
          ".U2 > .pin39",
          ".U2 > .pin45",
          "DDR_clock_controller_R2",
          "DDR_clock_controller_R3",
          ".U2 > .pin22",
          ".U2 > .pin15",
          ".U2 > .pin33",
          ".U2 > .pin9",
          ".U2 > .pin21",
          ".U2 > .pin4",
          ".U2 > .pin3",
          ".U2 > .pin27",
          ".U2 > .pin16",
          ".R18 > .pin2",
          ".U2 > .pin14",
          ".U2 > .pin17",
          ".U2 > .pin8",
          ".U2 > .pin11",
          ".U2 > .pin2",
          ".U2 > .pin10",
          ".U2 > .pin29",
          ".U2 > .pin20",
          ".U2 > .pin28",
          ".U2 > .pin40",
          ".U2 > .pin37",
          ".U2 > .pin35",
          ".U2 > .pin42",
          ".U2 > .pin46",
          ".U2 > .pin34",
          "DDR_032",
          "DDR_033",
          "DDR_034",
          "DDR_035",
          "DDR_037",
          "DDR_038",
          "DDR_039",
          "DDR_040",
          "DDR_058",
          "DDR_064",
          "DDR_065",
          "DDR_041",
          "DDR_042",
          "DDR_043",
          "DDR_044",
          "DDR_045",
          "DDR_046",
          "DDR_048",
          "DDR_049",
          "DDR_059",
          "DDR_066",
          "DDR_067",
        ]}
      />
      <autoroutingphase name="REMAINING" autorouter="auto_local" />
      <NativePart part={source.parts[0]} />
      <fanout
        name="U2_FANOUT"
        pcbX={-20.579999999999984}
        pcbY={0.2949999999999875}
        autorouter="fanout"
        fanoutRoutingLayers={["top", "inner2", "inner4", "inner5", "bottom"]}
      >
        <NativePart part={{ ...source.parts[1], x: 0, y: 0 }} />
      </fanout>
      <fanout
        name="U1_FANOUT"
        pcbX={-0.8799999999999955}
        pcbY={-1.2050000000000125}
        autorouter="fanout"
        fanoutRoutingLayers={["top", "inner2", "inner4", "inner5", "bottom"]}
      >
        <NativePart part={{ ...source.parts[2], x: 0, y: 0 }} />
      </fanout>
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
      <NativePart part={source.parts[20]} />
      <NativePart part={source.parts[21]} />
      <NativePart part={source.parts[22]} />
      <NativePart part={source.parts[23]} />
      <NativePart part={source.parts[24]} />
      <NativePart part={source.parts[25]} />
      <NativePart part={source.parts[26]} />
      <NativePart part={source.parts[27]} />
      <NativePart part={source.parts[28]} />
      <fanout
        name="U3_FANOUT"
        pcbX={-20.579999999999984}
        pcbY={-11.705000000000013}
        autorouter="fanout"
        fanoutRoutingLayers={["top", "inner2", "inner4", "inner5", "bottom"]}
      >
        <NativePart part={{ ...source.parts[29], x: 0, y: 0 }} />
      </fanout>
      <NativePart part={source.parts[30]} />
      <NativePart part={source.parts[31]} />
      <NativePart part={source.parts[32]} />
      <net
        name="DDR_000"
        connectsTo={[
          ".U2 > .pin22",
          ".U1 > .pin261",
          ".R15 > .pin2",
          ".U3 > .pin22",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_001"
        connectsTo={[
          ".U2 > .pin15",
          ".U1 > .pin274",
          ".R16 > .pin1",
          ".U3 > .pin15",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_002"
        connectsTo={[
          ".U2 > .pin33",
          ".U1 > .pin247",
          ".R25 > .pin1",
          ".U3 > .pin33",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_003"
        connectsTo={[
          ".U2 > .pin9",
          ".U1 > .pin153",
          ".R26 > .pin2",
          ".U3 > .pin9",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_004"
        connectsTo={[
          ".U2 > .pin21",
          ".U1 > .pin238",
          ".R27 > .pin1",
          ".U3 > .pin21",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_005"
        connectsTo={[
          ".U2 > .pin4",
          ".U1 > .pin310",
          ".R28 > .pin2",
          ".U3 > .pin4",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_006"
        connectsTo={[
          ".U2 > .pin3",
          ".U1 > .pin152",
          ".R29 > .pin1",
          ".U3 > .pin3",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_007"
        connectsTo={[
          ".U2 > .pin27",
          ".U1 > .pin240",
          ".R30 > .pin1",
          ".U3 > .pin27",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_008"
        connectsTo={[
          ".U2 > .pin16",
          ".U1 > .pin163",
          ".R17 > .pin1",
          ".U3 > .pin16",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_009"
        connectsTo={[
          ".R18 > .pin2",
          ".U2 > .pin23",
          ".U1 > .pin159",
          ".U3 > .pin23",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_010"
        connectsTo={[
          ".U2 > .pin14",
          ".U1 > .pin181",
          ".R19 > .pin2",
          ".U3 > .pin14",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_011"
        connectsTo={[
          ".U2 > .pin17",
          ".U1 > .pin342",
          ".R20 > .pin1",
          ".U3 > .pin17",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_012"
        connectsTo={[
          ".U2 > .pin8",
          ".U1 > .pin33",
          ".R21 > .pin1",
          ".U3 > .pin8",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_013"
        connectsTo={[
          ".U2 > .pin11",
          ".U1 > .pin347",
          ".R22 > .pin2",
          ".U3 > .pin11",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_014"
        connectsTo={[
          ".U2 > .pin2",
          ".U1 > .pin112",
          ".R23 > .pin1",
          ".U3 > .pin2",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_015"
        connectsTo={[
          ".U2 > .pin10",
          ".U1 > .pin354",
          ".R24 > .pin2",
          ".U3 > .pin10",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_016"
        connectsTo={[
          ".U2 > .pin29",
          ".U1 > .pin200",
          ".R31 > .pin2",
          ".U3 > .pin29",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_017"
        connectsTo={[
          ".U2 > .pin20",
          ".U1 > .pin177",
          ".R32 > .pin2",
          ".U3 > .pin20",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_018"
        connectsTo={[
          ".U2 > .pin28",
          ".U1 > .pin256",
          ".R33 > .pin2",
          ".U3 > .pin28",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_019"
        connectsTo={[
          ".U2 > .pin40",
          ".U1 > .pin156",
          ".R37 > .pin2",
          ".U3 > .pin40",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_020"
        connectsTo={[
          ".U2 > .pin37",
          ".U1 > .pin239",
          ".R34 > .pin2",
          ".U3 > .pin37",
          ".R132 > .pin2",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_021"
        connectsTo={[
          ".U2 > .pin39",
          ".R11 > .pin2",
          ".U3 > .pin39",
          ".R3 > .pin1",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_022"
        connectsTo={[
          ".U2 > .pin45",
          ".R11 > .pin1",
          ".U3 > .pin45",
          ".R2 > .pin2",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_023"
        connectsTo={[
          ".U2 > .pin35",
          ".U1 > .pin174",
          ".R35 > .pin1",
          ".U3 > .pin35",
        ]}
        nominalTraceWidth={0.127}
      />
      <trace
        name="DDR_024"
        from=".U2 > .pin51"
        to=".U1 > .pin326"
        thickness={0.127}
      />
      <trace
        name="DDR_025"
        from=".U2 > .pin66"
        to=".U1 > .pin320"
        thickness={0.127}
      />
      <trace
        name="DDR_026"
        from=".U2 > .pin90"
        to=".U1 > .pin141"
        thickness={0.127}
      />
      <trace
        name="DDR_027"
        from=".U2 > .pin99"
        to=".U1 > .pin142"
        thickness={0.127}
      />
      <trace
        name="DDR_028"
        from=".U2 > .pin87"
        to=".U1 > .pin86"
        thickness={0.127}
      />
      <trace
        name="DDR_029"
        from=".U2 > .pin97"
        to=".U1 > .pin140"
        thickness={0.127}
      />
      <trace
        name="DDR_030"
        from=".U2 > .pin98"
        to=".U1 > .pin29"
        thickness={0.127}
      />
      <trace
        name="DDR_031"
        from=".U2 > .pin86"
        to=".U1 > .pin111"
        thickness={0.127}
      />
      <trace
        name="DDR_032"
        from=".U1 > .pin418"
        to=".U3 > .pin67"
        thickness={0.127}
      />
      <trace
        name="DDR_033"
        from=".U1 > .pin379"
        to=".U3 > .pin52"
        thickness={0.127}
      />
      <trace
        name="DDR_034"
        from=".U1 > .pin376"
        to=".U3 > .pin59"
        thickness={0.127}
      />
      <trace
        name="DDR_035"
        from=".U1 > .pin414"
        to=".U3 > .pin66"
        thickness={0.127}
      />
      <trace
        name="DDR_036"
        from=".U2 > .pin69"
        to=".U1 > .pin290"
        thickness={0.127}
      />
      <trace
        name="DDR_037"
        from=".U1 > .pin430"
        to=".U3 > .pin50"
        thickness={0.127}
      />
      <trace
        name="DDR_038"
        from=".U1 > .pin327"
        to=".U3 > .pin69"
        thickness={0.127}
      />
      <trace
        name="DDR_039"
        from=".U1 > .pin378"
        to=".U3 > .pin74"
        thickness={0.127}
      />
      <trace
        name="DDR_040"
        from=".U1 > .pin429"
        to=".U3 > .pin51"
        thickness={0.127}
      />
      <trace
        name="DDR_041"
        from=".U1 > .pin73"
        to=".U3 > .pin84"
        thickness={0.127}
      />
      <trace
        name="DDR_042"
        from=".U1 > .pin131"
        to=".U3 > .pin97"
        thickness={0.127}
      />
      <trace
        name="DDR_043"
        from=".U1 > .pin4"
        to=".U3 > .pin98"
        thickness={0.127}
      />
      <trace
        name="DDR_044"
        from=".U1 > .pin5"
        to=".U3 > .pin87"
        thickness={0.127}
      />
      <trace
        name="DDR_045"
        from=".U1 > .pin51"
        to=".U3 > .pin86"
        thickness={0.127}
      />
      <trace
        name="DDR_046"
        from=".U1 > .pin54"
        to=".U3 > .pin99"
        thickness={0.127}
      />
      <trace
        name="DDR_047"
        from=".U2 > .pin50"
        to=".U1 > .pin314"
        thickness={0.127}
      />
      <trace
        name="DDR_048"
        from=".U1 > .pin53"
        to=".U3 > .pin79"
        thickness={0.127}
      />
      <trace
        name="DDR_049"
        from=".U1 > .pin31"
        to=".U3 > .pin90"
        thickness={0.127}
      />
      <trace
        name="DDR_050"
        from=".U2 > .pin59"
        to=".U1 > .pin211"
        thickness={0.127}
      />
      <trace
        name="DDR_051"
        from=".U2 > .pin74"
        to=".U1 > .pin316"
        thickness={0.127}
      />
      <trace
        name="DDR_052"
        from=".U2 > .pin52"
        to=".U1 > .pin297"
        thickness={0.127}
      />
      <trace
        name="DDR_053"
        from=".U2 > .pin67"
        to=".U1 > .pin351"
        thickness={0.127}
      />
      <trace
        name="DDR_054"
        from=".U2 > .pin79"
        to=".U1 > .pin217"
        thickness={0.127}
      />
      <trace
        name="DDR_055"
        from=".U2 > .pin84"
        to=".U1 > .pin225"
        thickness={0.127}
      />
      <trace
        name="DDR_056"
        from=".U2 > .pin73"
        to=".U1 > .pin319"
        thickness={0.127}
      />
      <trace
        name="DDR_057"
        from=".U2 > .pin80"
        to=".U1 > .pin265"
        thickness={0.127}
      />
      <trace
        name="DDR_058"
        from=".U1 > .pin384"
        to=".U3 > .pin73"
        thickness={0.127}
      />
      <trace
        name="DDR_059"
        from=".U1 > .pin36"
        to=".U3 > .pin80"
        thickness={0.127}
      />
      <trace
        name="DDR_060"
        from=".U2 > .pin58"
        to=".U1 > .pin294"
        thickness={0.127}
      />
      <trace
        name="DDR_061"
        from=".U2 > .pin68"
        to=".U1 > .pin311"
        thickness={0.127}
      />
      <trace
        name="DDR_062"
        from=".U2 > .pin91"
        to=".U1 > .pin178"
        thickness={0.127}
      />
      <trace
        name="DDR_063"
        from=".U2 > .pin85"
        to=".U1 > .pin237"
        thickness={0.127}
      />
      <trace
        name="DDR_064"
        from=".U1 > .pin419"
        to=".U3 > .pin58"
        thickness={0.127}
      />
      <trace
        name="DDR_065"
        from=".U1 > .pin383"
        to=".U3 > .pin68"
        thickness={0.127}
      />
      <trace
        name="DDR_066"
        from=".U1 > .pin69"
        to=".U3 > .pin91"
        thickness={0.127}
      />
      <trace
        name="DDR_067"
        from=".U1 > .pin95"
        to=".U3 > .pin85"
        thickness={0.127}
      />
      <net
        name="DDR_068"
        connectsTo={[
          ".U2 > .pin42",
          ".U1 > .pin148",
          ".R39 > .pin2",
          ".U3 > .pin42",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_069"
        connectsTo={[
          ".U2 > .pin46",
          ".U1 > .pin193",
          ".R38 > .pin1",
          ".U3 > .pin46",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_070"
        connectsTo={[
          ".U2 > .pin5",
          ".U1 > .pin348",
          ".R10 > .pin2",
          ".U3 > .pin5",
        ]}
        nominalTraceWidth={0.127}
      />
      <net
        name="DDR_071"
        connectsTo={[
          ".U2 > .pin34",
          ".U1 > .pin139",
          ".R36 > .pin2",
          ".U3 > .pin34",
        ]}
        nominalTraceWidth={0.127}
      />
      <trace
        name="DDR_clock_controller_R2"
        from=".U1 > .pin249"
        to=".R2 > .pin1"
        thickness={0.127}
      />
      <trace
        name="DDR_clock_controller_R3"
        from=".U1 > .pin273"
        to=".R3 > .pin2"
        thickness={0.127}
      />
      <bus
        name="U2_byte0"
        connections={[
          "DDR_024",
          "DDR_025",
          "DDR_036",
          "DDR_047",
          "DDR_050",
          "DDR_051",
          "DDR_052",
          "DDR_053",
          "DDR_056",
          "DDR_060",
          "DDR_061",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner4", "inner5", "bottom"]}
      />
      <bus
        name="U2_byte1"
        connections={[
          "DDR_026",
          "DDR_027",
          "DDR_028",
          "DDR_029",
          "DDR_030",
          "DDR_031",
          "DDR_054",
          "DDR_055",
          "DDR_057",
          "DDR_062",
          "DDR_063",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner4", "inner5", "bottom"]}
      />
      <bus
        name="U2_clock"
        connections={[
          ".U2 > .pin39",
          ".U2 > .pin45",
          "DDR_clock_controller_R2",
          "DDR_clock_controller_R3",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner4", "inner5", "bottom"]}
      />
      <bus
        name="U2_address_command"
        connections={[
          ".U2 > .pin22",
          ".U2 > .pin15",
          ".U2 > .pin33",
          ".U2 > .pin9",
          ".U2 > .pin21",
          ".U2 > .pin4",
          ".U2 > .pin3",
          ".U2 > .pin27",
          ".U2 > .pin16",
          ".R18 > .pin2",
          ".U2 > .pin14",
          ".U2 > .pin17",
          ".U2 > .pin8",
          ".U2 > .pin11",
          ".U2 > .pin2",
          ".U2 > .pin10",
          ".U2 > .pin29",
          ".U2 > .pin20",
          ".U2 > .pin28",
          ".U2 > .pin40",
          ".U2 > .pin37",
          ".U2 > .pin35",
          ".U2 > .pin42",
          ".U2 > .pin46",
          ".U2 > .pin34",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner4", "inner5", "bottom"]}
      />
      <bus
        name="U3_byte0"
        connections={[
          "DDR_032",
          "DDR_033",
          "DDR_034",
          "DDR_035",
          "DDR_037",
          "DDR_038",
          "DDR_039",
          "DDR_040",
          "DDR_058",
          "DDR_064",
          "DDR_065",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner4", "inner5", "bottom"]}
      />
      <bus
        name="U3_byte1"
        connections={[
          "DDR_041",
          "DDR_042",
          "DDR_043",
          "DDR_044",
          "DDR_045",
          "DDR_046",
          "DDR_048",
          "DDR_049",
          "DDR_059",
          "DDR_066",
          "DDR_067",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "inner2", "inner4", "inner5", "bottom"]}
      />
      <differentialpair
        name="U2_DQS0"
        positiveConnection="DDR_061"
        negativeConnection="DDR_060"
      />
      <differentialpair
        name="U2_DQS1"
        positiveConnection="DDR_063"
        negativeConnection="DDR_062"
      />
      <differentialpair
        name="U2_clock"
        positiveConnection=".U2 > .pin45"
        negativeConnection=".U2 > .pin39"
      />
      <differentialpair
        name="U3_DQS0"
        positiveConnection="DDR_065"
        negativeConnection="DDR_064"
      />
      <differentialpair
        name="U3_DQS1"
        positiveConnection="DDR_067"
        negativeConnection="DDR_066"
      />
    </board>
  )
}
