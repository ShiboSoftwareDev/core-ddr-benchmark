import { length } from "../../../bus-lanes-solver/lib/geometry"
import type { routePairs } from "./pairs"
import type { buildProblem } from "./routing-input"

// A straight run is a capsule and a through via spans every layer. Keep
// their real radii and angles when computing grid coverage.
export function reservePaths(
  problem: ReturnType<typeof buildProblem>,
  paths: ReturnType<typeof routePairs>,
) {
  const contacts: string[] = [],
    runs: string[] = []
  type ConnectionName = string
  const indices = new Map<ConnectionName, number>()
  for (const [index, group] of problem.groups.entries()) {
    for (const request of group.requests)
      indices.set(request.connection.name, index)
  }
  const seeded = new Set<number>()
  for (const trace of paths) {
    const index = indices.get(trace.connection_name)
    if (index === undefined) throw Error("Unknown reserved net")
    const owner = index + 1
    if (seeded.has(owner)) throw Error("Expected one path per reserved net")
    seeded.add(owner)
    const group = problem.groups[owner - 1]
    const ends = [trace.route[0], trace.route.at(-1)!]
    const ids: string[] = []
    for (const p of ends) {
      if (p.route_type !== "wire") throw Error("Missing pad contact")
      const index = group.pins.findIndex(
        (q) =>
          q.layers.includes(p.layer) && Math.hypot(q.x - p.x, q.y - p.y) < 1e-6,
      )
      if (index < 0) throw Error("Reserved route does not meet its terminal")
      contacts.push(owner + " " + index)
      ids.push(group.pins[index].id)
    }
    Object.assign(ends[0], { start_pcb_port_id: ids[0] })
    Object.assign(ends[1], { end_pcb_port_id: ids[1] })
    trace.connectsTo = ids
    for (const [i, p] of trace.route.entries()) {
      if (p.route_type === "via") {
        const d = p.via_diameter
        runs.push([p.x, p.y, d, d, 1, 0, 3, owner, 0].join(" "))
        continue
      }
      const q = trace.route[i - 1]
      if (q?.route_type !== "wire" || p.route_type !== "wire") continue
      const layer = problem.layers.indexOf(p.layer)
      if (layer < 0 || q.layer !== p.layer) throw Error("Bad reserved wire")
      const dx = q.x - p.x,
        dy = q.y - p.y
      runs.push(
        [
          (q.x + p.x) / 2,
          (q.y + p.y) / 2,
          Math.hypot(dx, dy) + p.width,
          p.width,
          1,
          (Math.atan2(dy, dx) * 180) / Math.PI,
          -layer - 1,
          owner,
          0,
        ].join(" "),
      )
    }
  }
  const fixed = new Map(paths.map((t) => [t.connection_name, length(t.route)]))
  const timing = problem.matches.map(({ names, tolerance }) => {
    const members: number[] = []
    const lengths: number[] = []
    for (const name of names) {
      const index = indices.get(name)
      if (index === undefined) throw Error("Unknown timing member " + name)
      const pinned = fixed.get(name)
      if (pinned === undefined) members.push(index)
      else lengths.push(pinned)
    }
    return [
      tolerance,
      lengths.length ? Math.min(...lengths) : -1,
      Math.max(0, ...lengths),
      members.length,
      ...members,
    ].join(" ")
  })
  return (
    [
      ...problem.header,
      problem.obstacles.length + runs.length,
      ...problem.obstacles,
      ...runs,
      contacts.length,
      ...contacts,
      timing.length,
      ...timing,
      problem.boundary.length,
      ...problem.boundary,
    ].join("\n") + "\n"
  )
}
