import { expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

test("a surface wire can traverse a pour keepout but must land on actual copper", () => {
  const dir = mkdtempSync(join(tmpdir(), "plane-contact-"))
  const dest = join(dir, "route")
  const input =
    [
      "0.1 0.3 0.2 0.18",
      "-3 -3 3 3 0 0",
      "1",
      "1 0.1 1 1",
      "0 0 0 terminal",
      "1",
      "0 0 1 1 0 0 0 0 0",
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
      [join(import.meta.dir, "grid"), "2", "0.05", "10", dest],
      { stdin: Buffer.from(input), timeout: 4000 },
    )
    if (solve.exitCode !== 0) throw Error(solve.stderr.toString())
    const [header, route] = readFileSync(dest, "utf8")
      .trim()
      .split("\n")
      .map((row) => row.split(" ").map(Number))
    const [x, y, step, columns] = header
    const [, , drop, ...cells] = route
    expect(drop).toBe(1)
    const last = cells.at(-1)!
    const dx = Math.max(0, Math.abs(x + step * (last % columns)) - 0.5)
    const dy = Math.max(
      0,
      Math.abs(y + step * Math.floor(last / columns)) - 0.5,
    )
    expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(0.25 - 1e-8)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
