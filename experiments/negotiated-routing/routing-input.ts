import { boundaryPlanes } from "./outline"
import type { AnyCircuitElement } from "circuit-json"
import type { SimpleRouteJson } from "../../../core/lib/utils/autorouting/SimpleRouteJson"

type Connection = SimpleRouteJson["connections"][number]
type Obstacle = SimpleRouteJson["obstacles"][number]
type SourcePortId = string
type PortId = string
type NetKey = string
export type Request = {
  input: SimpleRouteJson
  phases: { srj: SimpleRouteJson }[]
  elements: AnyCircuitElement[]
}
export type Pin = { x: number; y: number; layers: string[]; id: PortId }
export type RequestGroup = {
  key: NetKey
  pins: Pin[]
  requests: { stage: number; connection: Connection }[]
  plane?: string
  width: number
}

function collectRequests({ input, phases, elements }: Request): RequestGroup[] {
  const portKeys = new Map<PortId, NetKey>()
  const keys = new Map<SourcePortId, NetKey>()
  const result = new Map<NetKey, RequestGroup>()
  for (const part of elements) {
    if (part.type === "source_port" && part.subcircuit_connectivity_map_key)
      keys.set(part.source_port_id, part.subcircuit_connectivity_map_key)
  }
  for (const part of elements) {
    if (part.type !== "pcb_port") continue
    const key = keys.get(part.source_port_id)
    if (key) portKeys.set(part.pcb_port_id, key)
  }
  const ports = elements.filter((t) => t.type === "pcb_port")
  const bySource = Map.groupBy(ports, (p) => p.source_port_id)
  const aliases = elements.filter(
    (t) => t.type === "source_component_internal_connection",
  )
  const planes = new Map<Connection["name"], string>()
  for (const bus of input.buses ?? []) {
    if (bus.termination?.type !== "plane") continue
    for (const name of bus.connectionNames)
      planes.set(name, bus.termination.layer)
  }
  const included = new Set<Connection["name"]>()
  for (const [stage, phase] of phases.entries()) {
    for (const connection of phase.srj.connections) {
      if (included.has(connection.name)) continue
      included.add(connection.name)
      const ids = connection.pointsToConnect.map((p) => p.pcb_port_id)
      const key = portKeys.get(ids[0]!)
      if (!key || !ids.every((id) => id && portKeys.get(id) === key))
        throw Error("Inconsistent physical request " + connection.name)
      const width =
        connection.nominalTraceWidth ?? connection.width ?? input.minTraceWidth
      const group: RequestGroup = result.get(key) ?? {
        key,
        requests: [],
        width,
        pins: [],
      }
      if (width !== group.width) throw Error("Mixed widths within a net")
      group.requests.push({ stage, connection })
      group.plane ??= planes.get(connection.name)
      result.set(key, group)
    }
  }

  for (const alias of aliases) {
    const contacts = alias.source_port_ids.flatMap(
      (id) => bySource.get(id) ?? [],
    )
    const active = new Set(
      contacts
        .map((t) => portKeys.get(t.pcb_port_id))
        .filter((k) => k && result.has(k)),
    )
    if (active.size > 1)
      throw Error("Different requests share an internal connection")
    const key = [...active][0]
    if (key) for (const t of contacts) portKeys.set(t.pcb_port_id, key)
  }
  // Several copper pads may share one logical pin. The pieces approximating
  // one pad are a single terminal, but distinct pads must each be connected.
  type PadId = string
  const pads = new Map<PortId, Map<PadId, Obstacle>>()
  for (const pad of input.obstacles) {
    const { pcb_smtpad_id, pcb_port_id } = pad.circuitJsonMetadata ?? {}
    if (!pcb_smtpad_id || !pcb_port_id) continue
    let parts = pads.get(pcb_port_id)
    if (!parts) {
      parts = new Map()
      pads.set(pcb_port_id, parts)
    }
    const prev = parts.get(pcb_smtpad_id)
    if (!prev || prev.width * prev.height < pad.width * pad.height)
      parts.set(pcb_smtpad_id, pad)
  }
  for (const port of ports) {
    const id = port.pcb_port_id
    const group = result.get(portKeys.get(id)!)
    if (!group) continue
    const parts = pads.get(id)
    if (parts && parts.size > 1) {
      for (const part of parts.values())
        group.pins.push({ ...part.center, id, layers: part.layers })
    } else {
      group.pins.push({ x: port.x, y: port.y, id, layers: port.layers })
    }
  }
  const spans = new Map(
    [...result.values()].map((group) => [group, span(group)]),
  )
  return [...result.values()].sort(
    (a, b) =>
      Number(!!b.plane) - Number(!!a.plane) ||
      b.pins.length - a.pins.length ||
      spans.get(a)! - spans.get(b)!,
  )
}

function span(group: RequestGroup): number {
  const xs = group.pins.map((pin) => pin.x)
  const ys = group.pins.map((pin) => pin.y)
  return Math.hypot(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  )
}

function gridAnchor(obstacles: Obstacle[]): Obstacle["center"] {
  const circles = obstacles.filter((o) => o.shape === "circle")
  const families = Map.groupBy(circles, (o) => o.width)
  const dense = [...families.values()].sort((a, b) => b.length - a.length)[0]
  return dense?.[0]?.center ?? obstacles[0]!.center
}

export function buildProblem(request: Request) {
  const { input } = request
  if (
    request.phases.filter(({ srj }) => srj.differentialPairs?.length).length > 1
  )
    throw Error("Expected a single paired phase")
  const groups = collectRequests(request)
  const owners = new Map<PortId, number>()
  const allLayers = [
    "top",
    ...Array.from(
      { length: input.layerCount - 2 },
      (_, i) => "inner" + (i + 1),
    ),
    "bottom",
  ]
  const planes = new Set(groups.map((n) => n.plane).filter(Boolean))
  const layers = allLayers.filter((l) => !planes.has(l))
  const pads = input.obstacles.filter((o) => !o.isCopperPour)
  for (const bus of input.buses ?? []) {
    if (bus.termination?.type === "plane" || !bus.allowedLayers) continue
    if (layers.some((layer) => !bus.allowedLayers!.includes(layer)))
      throw Error("Bus requires a narrower layer domain")
  }
  const pours = input.obstacles.filter((o) => o.isCopperPour)
  if (
    planes.size !== 1 ||
    pours.some((p) => p.layers.some((l) => !planes.has(l)))
  )
    throw Error("Expected one dedicated plane")
  for (const group of groups) {
    if (!group.plane) continue
    if (!pours.length || !pours.every((o) => o.connectedTo.includes(group.key)))
      throw Error("Partial or unrelated plane")
  }
  const bounds = input.outline
  if (!bounds) throw Error("Missing board outline")
  const boundary = boundaryPlanes(bounds)
  if (input.traces?.length || input.allowBlindAndBuriedVias)
    throw Error("Expected a fresh through-via board")
  const xs = bounds.map((p) => p.x),
    ys = bounds.map((p) => p.y)
  const { x, y } = gridAnchor(pads)
  const lines = [
    [
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
      x,
      y,
    ].join(" "),
    String(groups.length),
  ]
  for (const [i, group] of groups.entries()) {
    if (!group.pins.length) throw Error("No terminals")
    lines.push(
      [i + 1, group.width, Number(!!group.plane), group.pins.length].join(" "),
    )
    for (const pin of group.pins) {
      const bottom = pin.layers[0] === "bottom"
      lines.push([pin.x, pin.y, Number(bottom), pin.id].join(" "))
      owners.set(pin.id, i + 1)
    }
  }
  const obstacles: string[] = []
  // Core omits pour-only keepouts from trace obstacles. Keep their
  // footprint for testing whether a plane drop can land on copper.
  for (const region of request.elements) {
    if (region.type !== "pcb_keepout" || !region.allow_traces) continue
    if (!region.layers.some((layer) => planes.has(layer))) continue
    if (region.shape === "outline")
      throw Error("Decompose pour keepout into rectangles before routing")
    const { x, y } = region.center
    const circle = region.shape === "circle"
    const w = circle ? region.radius * 2 : region.width
    const h = circle ? region.radius * 2 : region.height
    obstacles.push([x, y, w, h, Number(circle), 0, 0, 0, 0].join(" "))
  }
  for (const pad of pads) {
    const { center, width, height } = pad
    const angle = pad.ccwRotationDegrees ?? 0
    const swap = angle % 180 === 90
    const owner = owners.get(pad.circuitJsonMetadata?.pcb_port_id!) ?? -1
    const mask =
      Number(pad.layers.includes("top")) +
      2 * Number(pad.layers.includes("bottom"))
    if (!mask) throw Error("Interior obstacles not supported")
    obstacles.push(
      [
        center.x,
        center.y,
        swap ? height : width,
        swap ? width : height,
        Number(pad.shape === "circle" || String(pad.type) === "oval"),
        angle % 90,
        mask,
        owner,
        Number(!!pad.isNonPlatedHole),
      ].join(" "),
    )
  }
  const gap = input.minTraceToPadEdgeClearance!
  const via = input.minViaPadDiameter!
  const pitch = Math.min(0.05, gap / Math.SQRT2)
  lines.unshift(
    [
      gap,
      via,
      input.minBoardEdgeClearance,
      input.minTraceToHoleEdgeClearance,
    ].join(" "),
  )
  const matches = (input.buses ?? [])
    .filter((b) => b.maxLengthSkew !== undefined)
    .map((b) => ({
      tolerance: b.maxLengthSkew!,
      names: [
        ...new Set([
          ...b.connectionNames,
          ...(b.lengthMatchToConnectionNames ?? []),
        ]),
      ],
    }))
  return {
    matches,
    groups,
    allLayers,
    layers,
    pitch,
    header: lines,
    boundary,
    obstacles,
  }
}
