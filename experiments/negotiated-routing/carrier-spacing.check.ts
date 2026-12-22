import { expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

function routeLines({
  offset,
  side,
  pitch,
}: {
  offset: number
  side: number
  pitch: number
}): number[][] {
  const directory = mkdtempSync(join(tmpdir(), "test-carriers-"))
  const file = join(directory, "routes")
  const input =
    [
      "0.1 0.3 0.2 0.18",
      [offset - 4, -3, offset + 4, 3, offset, 0].join(" "),
      "2",
      "1 0.1 0 2",
      [offset - 2.5, -1, side, "a"].join(" "),
      [offset + 2.5, -1, side, "b"].join(" "),
      "2 0.1 0 2",
      [offset - 2, 1, side, "c"].join(" "),
      [offset + 2, 1, side, "d"].join(" "),
      "0",
      "0",
      "1",
      "0.5 -1 0 2 0 1",
      "4",
      `1 0 ${offset - 4}`,
      `-1 0 ${-offset - 4}`,
      "0 1 -3",
      "0 -1 -3",
    ].join("\n") + "\n"
  try {
    const solve = Bun.spawnSync(
      [join(import.meta.dir, "grid"), "3", String(pitch), "20", file],
      { stdin: Buffer.from(input), timeout: 4000 },
    )
    if (solve.exitCode !== 0) throw Error(solve.stderr.toString())
    const [header, ...paths] = readFileSync(file, "utf8")
      .trim()
      .split("\n")
      .map((line) => line.split(" ").map(Number))
    const [, , , columns, rows] = header
    const area = columns * rows
    const lengths = []
    for (const [, , , ...cells] of paths) {
      const viaSites: number[] = []
      let length = 0
      for (const [i, p] of cells.entries()) {
        if (i === 0) continue
        const q = cells[i - 1]
        if (Math.floor(q / area) !== Math.floor(p / area)) {
          expect(q % area).toBe(p % area)
          viaSites.push(p % area)
        }
        length += distance({ a: p % area, b: q % area, columns }) * pitch
      }
      expect(viaSites).toHaveLength(2)
      expect(
        distance({ a: viaSites[0], b: viaSites[1], columns }) * pitch,
      ).toBeGreaterThanOrEqual(0.4 - 1e-9)
      lengths.push(length)
    }
    expect(lengths).toHaveLength(2)
    expect(Math.abs(lengths[1] - lengths[0])).toBeLessThanOrEqual(0.5)
    return paths
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

function distance({
  a,
  b,
  columns,
}: { a: number; b: number; columns: number }): number {
  return Math.hypot(
    (a % columns) - (b % columns),
    Math.floor(a / columns) - Math.floor(b / columns),
  )
}

test("entry and exit barrels stay separate on either face, independent of grid origin", () => {
  for (const side of [0, 1]) {
    for (const pitch of [0.05, 0.1]) {
      const initial = routeLines({ offset: 0, side, pitch })
      expect(routeLines({ offset: 13, side, pitch })).toEqual(initial)
    }
  }
})
