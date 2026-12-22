import { expect, test } from "bun:test"
import { gunzipSync } from "node:zlib"
import type { BoardNet } from "../full-boards/orangecrab/board"
import type { NativePartData } from "../full-boards/native-part"

test("the full OrangeCrab keeps the original footprint and terminal assignments", async () => {
  const source = Bun.file(
    new URL("../full-boards/orangecrab/source.json.gz", import.meta.url),
  )
  const {
    width,
    height,
    parts,
    traces,
  }: {
    width: number
    height: number
    parts: NativePartData[]
    traces: BoardNet[]
  } = JSON.parse(gunzipSync(await source.bytes()).toString())
  expect([width, height]).toEqual([50.8, 22.86])
  expect(parts).toHaveLength(163)
  expect(
    parts.filter((part) => part.allowOffBoard).map((part) => part.name),
  ).toEqual(["J1", "J2"])
  expect(traces).toHaveLength(170)
  expect(traces.filter((net) => net.path.length > 1)).toHaveLength(152)
  // Only pads with an assigned KiCad net belong in the logical netlist.
  type Selector = string
  const pins = new Map<Selector, BoardNet["nativeNet"]>()
  for (const part of parts) {
    for (const pad of part.pads) {
      if (!pad.net) continue
      const selector = `.${part.name} > .${pad.pin}`
      pins.set(selector, pad.net)
    }
  }
  for (const net of traces) {
    expect(net.path).toEqual(
      net.endpoints.map(({ ref, pin }) => `.${ref} > .${pin}`),
    )
    for (const selector of net.path) {
      expect(pins.get(selector)).toBe(net.nativeNet)
      pins.delete(selector)
    }
  }
  expect(pins.size).toBe(0)
})
