import { expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

test("a pour exclusion still permits a signal via between opposite faces", () => {
  const dir = mkdtempSync(join(tmpdir(), "pour-crossing-"))
  const dest = join(dir, "path")
  const input =
    [
      "0.1 0.3 0.2 0.18",
      "-3 -3 3 3 0 0",
      "1",
      "1 0.1 0 2",
      "-1 0 0 left",
      "1 0 1 right",
      "1",
      "0 0 6 6 0 0 0 0 0",
      "0",
      "0",
      "4",
      "1 0 -3",
      "-1 0 -3",
      "0 1 -3",
      "0 -1 -3",
    ].join("\n") + "\n"
  try {
    const solve = Bun.spawnSync(
      [join(import.meta.dir, "grid"), "2", "0.05", "3", dest],
      { stdin: Buffer.from(input), timeout: 4000 },
    )
    expect(solve.exitCode).toBe(0)
    const [header, route] = readFileSync(dest, "utf8")
      .trim()
      .split("\n")
      .map((row) => row.split(" ").map(Number))
    const [, , , columns, rows] = header
    const [, , drop, ...cells] = route
    const layers = cells.map((cell) => Math.floor(cell / (rows * columns)))
    expect(drop).toBe(0)
    expect(
      layers.filter((layer, i) => i && layers[i - 1] !== layer),
    ).toHaveLength(1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
