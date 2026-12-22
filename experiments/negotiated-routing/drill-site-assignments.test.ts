import { expect, test } from "bun:test"
import { reservations } from "./reserve-drill-sites"

test("protect lost drill capacity only when no distinct assignment remains", () => {
  const before = [
    "1 A 0,0 1,0",
    "2 B 1,0 2,0",
    "3 C 0,0 1,0 2,0 3,0",
    "4 D 2,0 3,0",
  ].join("\n")
  const after = [
    "1 A 0,0 1,0",
    "2 B 1,0 2,0",
    "3 C 0,0 1,0",
    "4 D 2,0 1,0",
  ].join("\n")
  const blocked = new Set<string>()
  expect(reservations({ before, after: before, blocked })).toEqual([])
  expect(reservations({ before, after, blocked })).toEqual([{ x: 3, y: 0 }])
  expect(reservations({ before, after, blocked })).toEqual([])
})
