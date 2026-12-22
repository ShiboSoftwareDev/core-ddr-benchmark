type Vertex = { x: number; y: number }

// A convex board is the intersection of its inward edge half-planes.
// Unit normals give clearance in millimetres for any wire or via radius.
export function boundaryPlanes(vertices: Vertex[]): string[] {
  const origin = {
    x: vertices.reduce((sum, p) => sum + p.x, 0) / vertices.length,
    y: vertices.reduce((sum, p) => sum + p.y, 0) / vertices.length,
  }
  const planes: string[] = []
  for (const [i, a] of vertices.entries()) {
    const b = vertices[(i + 1) % vertices.length]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const length = Math.hypot(dx, dy)
    if (length < 1e-10) continue
    const sign = Math.sign(dx * (origin.y - a.y) - dy * (origin.x - a.x))
    const nx = (-sign * dy) / length
    const ny = (sign * dx) / length
    const offset = nx * a.x + ny * a.y
    if (!sign || vertices.some((p) => nx * p.x + ny * p.y < offset - 1e-7)) {
      throw Error("Expected a convex board outline")
    }
    planes.push([nx, ny, offset].join(" "))
  }
  if (planes.length < 3) throw Error("Invalid outline")
  return planes
}
