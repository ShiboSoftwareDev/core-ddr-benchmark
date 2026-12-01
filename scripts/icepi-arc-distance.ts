// Exact boundary distance for the two circular arcs in the failing Flatten predicate.
export function arcDistance(a, b) {
  const tau = 2 * Math.PI
  const wrap = x => ((x % tau) + tau) % tau
  const angleOnArc = (arc, angle) =>
    arc.sweep >= tau - 1e-12 ||
    (arc.counterClockwise ? wrap(angle - arc.startAngle) : wrap(arc.startAngle - angle)) <= arc.sweep + 1e-12
  const xy = (arc, theta) => ({ x: arc.pc.x + arc.r * Math.cos(theta), y: arc.pc.y + arc.r * Math.sin(theta) })
  const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
  const pointToArc = (p, arc) => {
    const angle = Math.atan2(p.y - arc.pc.y, p.x - arc.pc.x)
    const endDistance = Math.min(d(p, arc.start), d(p, arc.end))
    return angleOnArc(arc, angle) ? Math.min(endDistance, Math.abs(d(p, arc.pc) - arc.r)) : endDistance
  }
  let result = Math.min(pointToArc(a.start,b),pointToArc(a.end,b),pointToArc(b.start,a),pointToArc(b.end,a))
  const centers = d(a.pc, b.pc)
  if (centers === 0) return result
  const phi = Math.atan2(b.pc.y - a.pc.y, b.pc.x - a.pc.x)
  for (const theta of [phi, phi + Math.PI]) {
    if (angleOnArc(a,theta)) result = Math.min(result,pointToArc(xy(a,theta),b))
    if (angleOnArc(b,theta)) result = Math.min(result,pointToArc(xy(b,theta),a))
  }
  if (centers <= a.r + b.r && centers >= Math.abs(a.r - b.r)) {
    const cos = (centers * centers + (a.r - b.r)*(a.r+b.r)) / (2 * centers * a.r)
    const t = Math.acos(Math.max(-1,Math.min(1,cos)))
    for (const theta of [phi+t, phi-t]) {
      const p=xy(a,theta)
      if (angleOnArc(a,theta) && angleOnArc(b,Math.atan2(p.y-b.pc.y,p.x-b.pc.x))) return 0
    }
  }
  return result
}
