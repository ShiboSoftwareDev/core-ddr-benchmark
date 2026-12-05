import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { getDdrPairPaths } from "../circuits/ddr-pair-paths"

test("OrangeCrab clock timing selects CPU-to-RAM trunks and retains both original termination taps", () => {
  const source = JSON.parse(
    gunzipSync(
      readFileSync(`${import.meta.dir}/../circuits/orangecrab.json.gz`),
    ).toString(),
  )
  const original = structuredClone(source)
  const pairs = getDdrPairPaths(source)
  expect(pairs).toHaveLength(1)
  expect(pairs[0].maxLengthSkew).toBe(0.254)
  expect(
    pairs[0].paths.map((path) => ({
      from: path.from,
      to: path.to,
      taps: path.taps,
    })),
  ).toEqual([
    { from: ".U3 > .pin278", to: ".U4 > .pin45", taps: [".R5 > .pin2"] },
    { from: ".U3 > .pin279", to: ".U4 > .pin39", taps: [".R13 > .pin2"] },
  ])
  expect(source).toEqual(original)
})
