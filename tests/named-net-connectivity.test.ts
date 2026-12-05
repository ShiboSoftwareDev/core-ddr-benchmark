import { expect, test } from "bun:test"
import type { PCBPort, PCBTrace, SourceNet, SourceTrace } from "circuit-json"
import { arePortsConnected, getNetSourceTraces } from "../scripts/connectivity"

test("named trunks and taps count only when their net's actual copper connects every terminal", () => {
  const net = {
    source_net_id: "clock_net",
    subcircuit_connectivity_map_key: "board_clock",
  } as SourceNet
  const trunk = {
    type: "source_trace",
    source_trace_id: "clock_trunk",
    connected_source_port_ids: ["cpu", "ram"],
    connected_source_net_ids: [],
    subcircuit_connectivity_map_key: "board_clock",
  } as SourceTrace
  const tap = {
    ...trunk,
    source_trace_id: "clock_tap",
    connected_source_port_ids: ["ram", "termination"],
  }
  const unrelated = {
    ...tap,
    source_trace_id: "unrelated_tap",
    subcircuit_connectivity_map_key: "other_net",
  }
  const members = getNetSourceTraces({ net, traces: [trunk, tap, unrelated] })
  expect(members).toEqual([trunk, tap])
  const memberIds = new Set(members.map((trace) => trace.source_trace_id))
  const ports = new Map([
    ["cpu", { x: 0, y: 0, layers: ["top"] } as PCBPort],
    ["ram", { x: 3, y: 0, layers: ["top"] } as PCBPort],
    ["termination", { x: 3, y: 1, layers: ["top"] } as PCBPort],
  ])
  const trunkCopper = {
    source_trace_id: trunk.source_trace_id,
    route: [
      { route_type: "wire", x: 0, y: 0, layer: "top", width: 0.1 },
      { route_type: "wire", x: 3, y: 0, layer: "top", width: 0.1 },
    ],
  } as PCBTrace
  const tapCopper = {
    source_trace_id: tap.source_trace_id,
    route: [
      { route_type: "wire", x: 3, y: 0, layer: "top", width: 0.1 },
      { route_type: "wire", x: 3, y: 1, layer: "top", width: 0.1 },
    ],
  } as PCBTrace
  const terminals = ["cpu", "ram", "termination"]
  expect(
    arePortsConnected(terminals, [trunkCopper, tapCopper], ports, []),
  ).toBe(true)
  expect(arePortsConnected(terminals, [trunkCopper], ports, [])).toBe(false)
  const foreignCopper = {
    ...tapCopper,
    source_trace_id: unrelated.source_trace_id,
  }
  const retainedCopper = [trunkCopper, foreignCopper].filter((trace) =>
    memberIds.has(trace.source_trace_id!),
  )
  expect(arePortsConnected(terminals, retainedCopper, ports, [])).toBe(false)
  expect(
    getNetSourceTraces({
      net: { source_net_id: "unkeyed_net" } as SourceNet,
      traces: [{ ...trunk, subcircuit_connectivity_map_key: undefined }],
    }),
  ).toEqual([])
})
