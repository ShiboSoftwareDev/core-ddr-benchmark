import { expect, test } from "bun:test"
import type { PcbStackup } from "circuit-json"
import { getViaDepthMeasurer } from "../scripts/via-depth"

test("via travel includes the dielectric and both half copper thicknesses", () => {
  const depth = getViaDepthMeasurer({ layers: [
    { layer_type: "copper", layer: "top", thickness: 0.04 },
    { layer_type: "dielectric", thickness: 0.1 },
    { layer_type: "copper", layer: "inner1", thickness: 0.02 },
    { layer_type: "dielectric", thickness: 1.4 },
    { layer_type: "copper", layer: "bottom", thickness: 0.04 },
  ] } as PcbStackup)
  expect(depth("inner1", "top")).toBeCloseTo(0.13, 8)
  expect(depth("top", "bottom")).toBeCloseTo(1.56, 8)
  expect(() => depth("top", "inner2")).toThrow()
})
