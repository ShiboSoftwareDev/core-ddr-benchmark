export type Site = string
type PortId = string
type Point = { x: number; y: number }

// Only enclosed terminals need a drill. The probe omits pins with a
// same-net neighbor reachable on their current layer.
function candidates(report: string): Map<PortId, Site[]> {
  const result = new Map<PortId, Site[]>()
  for (const row of report.trim().split("\n")) {
    const [, pin, ...sites] = row.split(" ")
    if (pin) result.set(pin, sites)
  }
  return result
}

// Reassign a previous contact before rejecting a shared site. A local
// count alone misses clusters with fewer distinct exits than contacts.
function assignSite({
  pin,
  owners,
  choices,
  seen,
}: {
  pin: PortId
  owners: Map<Site, PortId>
  choices: Map<PortId, Site[]>
  seen: Set<Site>
}): boolean {
  for (const site of choices.get(pin) ?? []) {
    if (seen.has(site)) continue
    seen.add(site)
    const owner = owners.get(site)
    if (owner && !assignSite({ pin: owner, owners, choices, seen })) continue
    owners.set(site, pin)
    return true
  }
  return false
}

export function reservations({
  before,
  after,
  blocked,
}: {
  before: string
  after: string
  blocked: Set<Site>
}): Point[] {
  const original = candidates(before)
  const choices = candidates(after)
  const owners = new Map<Site, PortId>()
  const sites: Point[] = []
  const contacts = [...choices].sort((a, b) => a[1].length - b[1].length)
  for (const [pin, remaining] of contacts) {
    if (assignSite({ pin, owners, choices, seen: new Set() })) continue
    const lost = original
      .get(pin)
      ?.find((site) => !remaining.includes(site) && !blocked.has(site))
    if (!lost) continue
    blocked.add(lost)
    sites.push(point(lost))
  }
  return sites
}

// A pair may take both exits of an enclosed contact. Protect a distinct
// drill site up front when there is at most one alternative. Pair terminals
// use their own launch vias and must remain free for the pair solver.
export function reserveScarceExits({
  before,
  pairPorts,
  blocked,
}: {
  before: string
  pairPorts: Set<PortId>
  blocked: Set<Site>
}): Point[] {
  const choices = candidates(before)
  const owners = new Map<Site, PortId>()
  for (const [pin, exits] of choices) {
    if (pairPorts.has(pin) || exits.length > 2) continue
    assignSite({ pin, owners, choices, seen: new Set() })
  }
  return Array.from(owners.keys(), (site) => {
    blocked.add(site)
    return point(site)
  })
}

function point(site: Site): Point {
  const [x, y] = site.split(",").map(Number)
  return { x, y }
}
