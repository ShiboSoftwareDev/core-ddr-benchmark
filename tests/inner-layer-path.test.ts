import { expect, test } from "bun:test"
import type { PCBPort, PCBTrace, PCBVia } from "circuit-json"
import { createCopperPathMeasurer } from "../scripts/path-length"

test("a branch through a via only traverses the layers between its endpoints", () => {
  const route: PCBTrace = { type: "pcb_trace", pcb_trace_id: "data", route: [] }
  const via = { pcb_trace_id: "data", x: 0, y: 0, layers: ["bottom", "inner1", "top", "inner2"] } as PCBVia
  const ports = new Map([
    ["a", { x: 0, y: 0, layers: ["inner1"] } as PCBPort],
    ["b", { x: 0, y: 0, layers: ["inner2"] } as PCBPort],
  ])
  const depths: Record<string, number> = { top: 0, inner1: 0.12, inner2: 1.38, bottom: 1.5 }
  const measure = createCopperPathMeasurer([route], ports, [via], (from, to) => Math.abs(depths[from] - depths[to]))
  expect(measure("a", "b")).toBeCloseTo(1.26, 8)
})
