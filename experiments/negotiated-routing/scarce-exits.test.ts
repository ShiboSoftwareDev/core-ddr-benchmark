import { expect, test } from "bun:test"
import { reserveScarceExits } from "./reserve-drill-sites"

test("share scarce launches without reserving pair or open-field terminals", () => {
  const before = ["1 A 0,0 1,0", "2 B 0,0", "3 C 2,0", "4 D 3,0 4,0 5,0"].join(
    "\n",
  )
  const blocked = new Set<string>()
  const result = reserveScarceExits({
    before,
    pairPorts: new Set(["C"]),
    blocked,
  })
  expect(result).toEqual([
    { x: 0, y: 0 },
    { x: 1, y: 0 },
  ])
  expect(blocked).toEqual(new Set(["0,0", "1,0"]))
})
