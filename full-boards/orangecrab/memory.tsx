import type { BusProps } from "@tscircuit/props"
import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { Fragment, type ReactElement } from "react"
import type { BoardNet } from "./board"

const clock = ["N020_RAM_CK__U4_PATH", "N021_RAM_CK__U4_PATH"]
// The schematic calls the strobe wired to U4's low byte UDQS. Follow the
// memory balls for the byte checks and keep the KiCad classes separately.
const lowStrobe = ["N047_RAM_UDQS_", "N048_RAM_UDQS_"]
const highStrobe = ["N041_RAM_LDQS_", "N042_RAM_LDQS_"]
const lowData = [
  "N024_RAM_D0",
  "N025_RAM_D1",
  "N032_RAM_D2",
  "N033_RAM_D3",
  "N034_RAM_D4",
  "N035_RAM_D5",
  "N036_RAM_D6",
  "N037_RAM_D7",
  "N040_RAM_LDM",
]
const highData = [
  "N026_RAM_D10",
  "N027_RAM_D11",
  "N028_RAM_D12",
  "N029_RAM_D13",
  "N030_RAM_D14",
  "N031_RAM_D15",
  "N038_RAM_D8",
  "N039_RAM_D9",
]
const control = [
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
]
const groups = [
  {
    name: "U4_byte0",
    connections: [...lowData, ...lowStrobe],
    maxLengthSkew: 1.27,
  },
  {
    name: "U4_byte1",
    connections: [...highData, ...highStrobe, "N046_RAM_UDM"],
    maxLengthSkew: 1.27,
  },
  {
    name: "U4_clock",
    connections: clock,
    maxLengthSkew: 2.54,
    lengthMatchTo: ".DDR3_CTRL_LM1_0",
  },
  { name: "DDR3_CTRL_LM1_0", connections: control, maxLengthSkew: 1 },
  {
    name: "DDR3_DQS0_LM1_0",
    connections: [...lowData, ...highStrobe],
    maxLengthSkew: 1,
  },
  {
    name: "DDR3_DQS1_LM1_0",
    connections: [...highData, "N046_RAM_UDM", ...lowStrobe],
    maxLengthSkew: 1,
  },
  {
    name: "U4_inter_byte_DQS___9_9_",
    connections: [...lowStrobe, ...highStrobe],
    maxLengthSkew: 2.54,
  },
]
const pairs = [
  { name: "U4_DQS0", signals: lowStrobe },
  { name: "U4_DQS1", signals: highStrobe },
  { name: "U4_clock_pair", signals: clock },
]

// Use the memory benchmark's stable names. The full board supplies every
// port, width and pad location, including the two clock termination branches.
const benchmark: { traces: Pick<BoardNet, "nativeNet" | "name">[] } =
  JSON.parse(
    gunzipSync(
      readFileSync(
        new URL("../../circuits/orangecrab.json.gz", import.meta.url),
      ),
    ).toString(),
  )

function getClockTerminals(net: BoardNet): {
  fpga: string
  ram: string
  resistor: string
} {
  const fpga = net.path.find((port) => port.startsWith(".U3 > "))
  const ram = net.path.find((port) => port.startsWith(".U4 > "))
  const resistor = net.path.find((port) => port.startsWith(".R"))
  if (!fpga || !ram || !resistor || net.path.length !== 3) {
    throw new Error(`Invalid clock terminals on ${net.nativeNet}`)
  }
  return { fpga, ram, resistor }
}

export function Memory({
  nets,
  phaseIndex,
  layers = ["top", "inner2", "inner3", "inner4", "bottom"],
}: {
  nets: BoardNet[]
  phaseIndex: number
  layers?: BusProps["pcbAllowedLayers"]
}): ReactElement {
  const byNet = new Map(nets.map((net) => [net.nativeNet, net]))
  const ordered = benchmark.traces.map(({ nativeNet, name }) => {
    const net = byNet.get(nativeNet)
    if (!net) throw new Error(`Missing memory net ${nativeNet}`)
    if (!clock.includes(name + "_U4_PATH") && net.path.length !== 2) {
      throw new Error(`Expected two terminals on ${nativeNet}`)
    }
    byNet.delete(nativeNet)
    return { ...net, name }
  })
  if (byNet.size || ordered.length !== nets.length)
    throw new Error("Unexpected memory net")
  const clockNets = ordered.filter((net) =>
    clock.includes(net.name + "_U4_PATH"),
  )
  return (
    <>
      <autoroutingphase
        name="BUSES"
        phaseIndex={phaseIndex}
        autorouter="bus_lanes"
        connections={[...new Set(groups.flatMap((group) => group.connections))]}
      />
      {ordered.map((net) => {
        const { name } = net
        if (clockNets.includes(net)) {
          const { resistor, fpga, ram } = getClockTerminals(net)
          return (
            <Fragment key={name}>
              <net
                name={name}
                connectsTo={[fpga, resistor, ram]}
                nominalTraceWidth={net.width}
                routingPhaseIndex={phaseIndex + 1}
              />
            </Fragment>
          )
        }
        return (
          <Fragment key={name}>
            <trace
              name={name}
              from={net.path[0]}
              to={net.path[1]}
              thickness={net.width}
              routingPhaseIndex={
                net.nativeNet === "RAM_RESET#" ? phaseIndex + 1 : undefined
              }
            />
          </Fragment>
        )
      })}
      {groups.map((group) => (
        <Fragment key={group.name}>
          <bus
            {...group}
            routingPhaseIndex={phaseIndex}
            pcbAllowedLayers={[...layers]}
          />
        </Fragment>
      ))}
      {clockNets.map((net) => {
        const { fpga, ram } = getClockTerminals(net)
        return (
          <Fragment key={net.name}>
            <trace
              name={net.name + "_U4_PATH"}
              from={fpga}
              to={ram}
              thickness={net.width}
            />
          </Fragment>
        )
      })}
      {pairs.map(({ name, signals }) => (
        <Fragment key={name}>
          <differentialpair
            name={name}
            pcbTraceGap={0.089}
            maxUncoupledLength={7.5}
            positiveConnection={signals[0]}
            negativeConnection={signals[1]}
            maxLengthSkew={0.254}
          />
        </Fragment>
      ))}
    </>
  )
}
