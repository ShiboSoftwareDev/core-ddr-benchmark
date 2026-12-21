import type { PcbStackup } from "circuit-json"

type LayerName = string

/** Measure only the part of the barrel used by the signal. Coordinates are
 * millimetres from the top of the stack, including mask and dielectric. */
export function getViaDepthMeasurer(stackup: PcbStackup): (from: string, to: string) => number {
  const centers = new Map<LayerName, number>()
  let depth = 0
  for (const layer of stackup.layers) {
    if (layer.layer_type === "copper") centers.set(layer.layer, depth + layer.thickness / 2)
    depth += layer.thickness ?? 0
  }
  return (from, to) => {
    const start = centers.get(from)
    const end = centers.get(to)
    if (start === undefined || end === undefined) throw new Error(`Missing copper layer in via span ${from} to ${to}`)
    return Math.abs(end - start)
  }
}
