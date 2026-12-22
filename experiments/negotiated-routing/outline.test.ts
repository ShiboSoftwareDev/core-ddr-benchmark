import { expect, test } from "bun:test"
import { boundaryPlanes } from "./outline"

test("the actual corner cuts limit grid clearance in either outline direction", () => {
  const vertices = [
    { x: 2, y: -3 },
    { x: 7, y: -3 },
    { x: 7, y: 0 },
    { x: 5, y: 2 },
    { x: 2, y: 2 },
  ]
  for (const ring of [vertices, vertices.toReversed()]) {
    const planes = boundaryPlanes(ring)
    const gapsAt = (x: number, y: number) =>
      planes.map((line) => {
        const [a, b, offset] = line.split(" ").map(Number)
        return a * x + b * y - offset
      })
    expect(Math.min(...gapsAt(6, 1))).toBeCloseTo(0, 9)
    expect(Math.min(...gapsAt(6, 1.5))).toBeLessThan(0)
    expect(Math.min(...gapsAt(6, 0.5))).toBeCloseTo(Math.SQRT1_2 / 2, 9)
  }
  expect(() => boundaryPlanes(vertices.with(3, { x: 4, y: -1 }))).toThrow(
    "convex",
  )
})
