import type { ReactElement } from "react"
import { loadNativeSource } from "./load-native-source"
import { NativePart } from "../circuits/native-part"

const source = loadNativeSource("h3")

/** Original PCB geometry in board-world mm: +X right, +Y up, +Z above.
 * Fanout groups translate chip-local positions; no copper or via sites are supplied. */
export default function Circuit(): ReactElement {
  return (
    <board
      title="Allwinner H3 DDR3 16x1"
      width={43.18000000000001}
      height={25.39999999999999}
      layers={2}
      schematicDisabled
      autorouter="auto_local"
      isViaInPadAllowed={false}
      minTraceWidth={0.1143}
      minTraceToPadEdgeClearance={0.0889}
      minViaEdgeToPadEdgeClearance={0.0889}
      minViaPadDiameter={0.45}
      minViaHoleDiameter={0.2}
    >
      <autoroutingphase
        name="BUSES"
        phaseIndex={0}
        autorouter="bus_lanes"
        connections={[
          "N026_SDQ0",
          "N027_SDQ1",
          "N034_SDQ2",
          "N035_SDQ3",
          "N036_SDQ4",
          "N037_SDQ5",
          "N038_SDQ6",
          "N039_SDQ7",
          "N042_SDQM0",
          "N044_SDQS0N",
          "N045_SDQS0P",
          "N028_SDQ10",
          "N029_SDQ11",
          "N030_SDQ12",
          "N031_SDQ13",
          "N032_SDQ14",
          "N033_SDQ15",
          "N040_SDQ8",
          "N041_SDQ9",
          "N043_SDQM1",
          "N046_SDQS1N",
          "N047_SDQS1P",
          ".DU1 > .pin58",
          ".DU1 > .pin52",
          "N000_SA0",
          "N001_SA1",
          "N002_SA10",
          "N003_SA11",
          "N004_SA12",
          "N005_SA13",
          "N006_SA14",
          "N007_SA15",
          "N008_SA2",
          "N009_SA3",
          "N010_SA4",
          "N011_SA5",
          "N012_SA6",
          "N013_SA7",
          "N014_SA8",
          "N015_SA9",
          "N016_SBA0",
          "N017_SBA1",
          "N018_SBA2",
          "N019_SCAS",
          "N020_SCKE0",
          "N021_SCKE1",
          "N024_SCS0",
          "N025_SCS1",
          "N048_SODT0",
          "N049_SODT1",
          "N050_SRAS",
          "N052_SWE",
        ]}
      />
      <autoroutingphase name="REMAINING" autorouter="auto_local" />
      <fanout
        name="DU1_FANOUT"
        pcbX={9.118599999999986}
        pcbY={1.4791939999999926}
        autorouter="fanout"
        fanoutRoutingLayers={["top", "bottom"]}
      >
        <NativePart part={{ ...source.parts[0], x: 0, y: 0 }} />
      </fanout>
      <fanout
        name="U1_FANOUT"
        pcbX={-10.519435000000001}
        pcbY={2.1145249999999933}
        autorouter="fanout"
        fanoutRoutingLayers={["top", "bottom"]}
      >
        <NativePart part={{ ...source.parts[1], x: 0, y: 0 }} />
      </fanout>
      <NativePart part={source.parts[2]} />
      <trace
        name="N000_SA0"
        from=".DU1 > .pin75"
        to=".U1 > .pin285"
        thickness={0.1143}
      />
      <trace
        name="N001_SA1"
        from=".DU1 > .pin82"
        to=".U1 > .pin296"
        thickness={0.1143}
      />
      <trace
        name="N002_SA10"
        from=".DU1 > .pin64"
        to=".U1 > .pin250"
        thickness={0.1143}
      />
      <trace
        name="N003_SA11"
        from=".DU1 > .pin88"
        to=".U1 > .pin234"
        thickness={0.1143}
      />
      <trace
        name="N004_SA12"
        from=".DU1 > .pin76"
        to=".U1 > .pin266"
        thickness={0.1143}
      />
      <trace
        name="N005_SA13"
        from=".DU1 > .pin93"
        to=".U1 > .pin308"
        thickness={0.1143}
      />
      <trace
        name="N006_SA14"
        from=".DU1 > .pin94"
        to=".U1 > .pin233"
        thickness={0.1143}
      />
      <trace
        name="N007_SA15"
        from=".DU1 > .pin70"
        to=".U1 > .pin265"
        thickness={0.1143}
      />
      <trace
        name="N008_SA2"
        from=".DU1 > .pin81"
        to=".U1 > .pin312"
        thickness={0.1143}
      />
      <trace
        name="N009_SA3"
        from=".DU1 > .pin74"
        to=".U1 > .pin313"
        thickness={0.1143}
      />
      <trace
        name="N010_SA4"
        from=".DU1 > .pin83"
        to=".U1 > .pin314"
        thickness={0.1143}
      />
      <trace
        name="N011_SA5"
        from=".DU1 > .pin80"
        to=".U1 > .pin345"
        thickness={0.1143}
      />
      <trace
        name="N012_SA6"
        from=".DU1 > .pin89"
        to=".U1 > .pin346"
        thickness={0.1143}
      />
      <trace
        name="N013_SA7"
        from=".DU1 > .pin86"
        to=".U1 > .pin310"
        thickness={0.1143}
      />
      <trace
        name="N014_SA8"
        from=".DU1 > .pin95"
        to=".U1 > .pin326"
        thickness={0.1143}
      />
      <trace
        name="N015_SA9"
        from=".DU1 > .pin87"
        to=".U1 > .pin344"
        thickness={0.1143}
      />
      <trace
        name="N016_SBA0"
        from=".DU1 > .pin68"
        to=".U1 > .pin325"
        thickness={0.1143}
      />
      <trace
        name="N017_SBA1"
        from=".DU1 > .pin77"
        to=".U1 > .pin286"
        thickness={0.1143}
      />
      <trace
        name="N018_SBA2"
        from=".DU1 > .pin69"
        to=".U1 > .pin311"
        thickness={0.1143}
      />
      <trace
        name="N019_SCAS"
        from=".DU1 > .pin57"
        to=".U1 > .pin294"
        thickness={0.1143}
      />
      <trace
        name="N020_SCKE0"
        from=".DU1 > .pin60"
        to=".U1 > .pin32"
        thickness={0.1143}
      />
      <trace
        name="N021_SCKE1"
        from=".DU1 > .pin54"
        to=".U1 > .pin347"
        thickness={0.1143}
      />
      <net
        name="N022_SCKN"
        connectsTo={[".DU1 > .pin58", ".U1 > .pin31", ".R1 > .pin2"]}
        nominalTraceWidth={0.1143}
      />
      <net
        name="N023_SCKP"
        connectsTo={[".DU1 > .pin52", ".U1 > .pin30", ".R1 > .pin1"]}
        nominalTraceWidth={0.1143}
      />
      <trace
        name="N024_SCS0"
        from=".DU1 > .pin62"
        to=".U1 > .pin327"
        thickness={0.1143}
      />
      <trace
        name="N025_SCS1"
        from=".DU1 > .pin61"
        to=".U1 > .pin328"
        thickness={0.1143}
      />
      <trace
        name="N026_SDQ0"
        from=".DU1 > .pin35"
        to=".U1 > .pin235"
        thickness={0.1143}
      />
      <trace
        name="N027_SDQ1"
        from=".DU1 > .pin32"
        to=".U1 > .pin252"
        thickness={0.1143}
      />
      <trace
        name="N028_SDQ10"
        from=".DU1 > .pin17"
        to=".U1 > .pin149"
        thickness={0.1143}
      />
      <trace
        name="N029_SDQ11"
        from=".DU1 > .pin14"
        to=".U1 > .pin166"
        thickness={0.1143}
      />
      <trace
        name="N030_SDQ12"
        from=".DU1 > .pin2"
        to=".U1 > .pin199"
        thickness={0.1143}
      />
      <trace
        name="N031_SDQ13"
        from=".DU1 > .pin22"
        to=".U1 > .pin200"
        thickness={0.1143}
      />
      <trace
        name="N032_SDQ14"
        from=".DU1 > .pin15"
        to=".U1 > .pin219"
        thickness={0.1143}
      />
      <trace
        name="N033_SDQ15"
        from=".DU1 > .pin11"
        to=".U1 > .pin217"
        thickness={0.1143}
      />
      <trace
        name="N034_SDQ2"
        from=".DU1 > .pin34"
        to=".U1 > .pin251"
        thickness={0.1143}
      />
      <trace
        name="N035_SDQ3"
        from=".DU1 > .pin38"
        to=".U1 > .pin299"
        thickness={0.1143}
      />
      <trace
        name="N036_SDQ4"
        from=".DU1 > .pin27"
        to=".U1 > .pin267"
        thickness={0.1143}
      />
      <trace
        name="N037_SDQ5"
        from=".DU1 > .pin46"
        to=".U1 > .pin287"
        thickness={0.1143}
      />
      <trace
        name="N038_SDQ6"
        from=".DU1 > .pin47"
        to=".U1 > .pin297"
        thickness={0.1143}
      />
      <trace
        name="N039_SDQ7"
        from=".DU1 > .pin45"
        to=".U1 > .pin298"
        thickness={0.1143}
      />
      <trace
        name="N040_SDQ8"
        from=".DU1 > .pin4"
        to=".U1 > .pin164"
        thickness={0.1143}
      />
      <trace
        name="N041_SDQ9"
        from=".DU1 > .pin3"
        to=".U1 > .pin148"
        thickness={0.1143}
      />
      <trace
        name="N042_SDQM0"
        from=".DU1 > .pin28"
        to=".U1 > .pin218"
        thickness={0.1143}
      />
      <trace
        name="N043_SDQM1"
        from=".DU1 > .pin21"
        to=".U1 > .pin131"
        thickness={0.1143}
      />
      <trace
        name="N044_SDQS0N"
        from=".DU1 > .pin39"
        to=".U1 > .pin269"
        thickness={0.1143}
      />
      <trace
        name="N045_SDQS0P"
        from=".DU1 > .pin33"
        to=".U1 > .pin268"
        thickness={0.1143}
      />
      <trace
        name="N046_SDQS1N"
        from=".DU1 > .pin10"
        to=".U1 > .pin165"
        thickness={0.1143}
      />
      <trace
        name="N047_SDQS1P"
        from=".DU1 > .pin16"
        to=".U1 > .pin184"
        thickness={0.1143}
      />
      <trace
        name="N048_SODT0"
        from=".DU1 > .pin55"
        to=".U1 > .pin321"
        thickness={0.1143}
      />
      <trace
        name="N049_SODT1"
        from=".DU1 > .pin49"
        to=".U1 > .pin307"
        thickness={0.1143}
      />
      <trace
        name="N050_SRAS"
        from=".DU1 > .pin51"
        to=".U1 > .pin309"
        thickness={0.1143}
      />
      <trace
        name="N051_SRST"
        from=".DU1 > .pin92"
        to=".U1 > .pin295"
        thickness={0.1143}
      />
      <trace
        name="N052_SWE"
        from=".DU1 > .pin63"
        to=".U1 > .pin323"
        thickness={0.1143}
      />
      <bus
        name="DU1_byte0"
        connections={[
          "N026_SDQ0",
          "N027_SDQ1",
          "N034_SDQ2",
          "N035_SDQ3",
          "N036_SDQ4",
          "N037_SDQ5",
          "N038_SDQ6",
          "N039_SDQ7",
          "N042_SDQM0",
          "N044_SDQS0N",
          "N045_SDQS0P",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "bottom"]}
      />
      <bus
        name="DU1_byte1"
        connections={[
          "N028_SDQ10",
          "N029_SDQ11",
          "N030_SDQ12",
          "N031_SDQ13",
          "N032_SDQ14",
          "N033_SDQ15",
          "N040_SDQ8",
          "N041_SDQ9",
          "N043_SDQM1",
          "N046_SDQS1N",
          "N047_SDQS1P",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "bottom"]}
      />
      <bus
        name="DU1_clock"
        connections={[".DU1 > .pin58", ".DU1 > .pin52"]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "bottom"]}
      />
      <bus
        name="DU1_address_command"
        connections={[
          "N000_SA0",
          "N001_SA1",
          "N002_SA10",
          "N003_SA11",
          "N004_SA12",
          "N005_SA13",
          "N006_SA14",
          "N007_SA15",
          "N008_SA2",
          "N009_SA3",
          "N010_SA4",
          "N011_SA5",
          "N012_SA6",
          "N013_SA7",
          "N014_SA8",
          "N015_SA9",
          "N016_SBA0",
          "N017_SBA1",
          "N018_SBA2",
          "N019_SCAS",
          "N020_SCKE0",
          "N021_SCKE1",
          "N024_SCS0",
          "N025_SCS1",
          "N048_SODT0",
          "N049_SODT1",
          "N050_SRAS",
          "N052_SWE",
        ]}
        routingPhaseIndex={0}
        pcbAllowedLayers={["top", "bottom"]}
      />
      <differentialpair
        name="DU1_DQS0"
        positiveConnection="N045_SDQS0P"
        negativeConnection="N044_SDQS0N"
        maxLengthSkew={0.254}
      />
      <differentialpair
        name="DU1_DQS1"
        positiveConnection="N047_SDQS1P"
        negativeConnection="N046_SDQS1N"
        maxLengthSkew={0.254}
      />
      <differentialpair
        name="DU1_clock"
        positiveConnection=".DU1 > .pin52"
        negativeConnection=".DU1 > .pin58"
        maxLengthSkew={0.254}
      />
    </board>
  )
}
