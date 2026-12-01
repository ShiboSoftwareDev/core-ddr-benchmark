import { Fragment } from "react"
import { isPointInsidePolygon } from "@tscircuit/math-utils"
import { icePiSbcLayout } from "./icepi-sbc-source"

const { parts, nets, pours } = icePiSbcLayout
export const planeNets = Object.fromEntries(
  (["inner1", "inner2"] as const).map(layer => [
    layer, [...new Set(pours.filter(pour => pour.layer === layer).map(pour => pour.selectorName))],
  ]),
)
const hasPlane = new Set(Object.values(planeNets).flat())
const packages = parts.filter(part => /bga/i.test(part.footprint))
const drops = packages.map(part => {
  const prefix = `.${part.name} > .`
  return {
    name: part.name,
    traces: nets.filter(net => hasPlane.has(net.selectorName)).flatMap(net =>
      net.pins.filter(pin => {
        if (!pin.startsWith(prefix)) return false
        const pad = part.pads.find(pad => pad.pin === pin.slice(prefix.length))
        if (!pad) return false
        const center = { x: part.x + pad.x, y: part.y + pad.y }
        return pours.some(pour => pour.layer.startsWith("inner") &&
          pour.selectorName === net.selectorName && isPointInsidePolygon(center, pour.outline))
      }).map(from => ({
        from, to: `net.${net.selectorName}`, name: `${part.name}_${from.slice(prefix.length)}_plane`,
      })),
    ),
  }
}).filter(part => part.traces.length)
export const planeDropPins = new Set(drops.flatMap(part => part.traces.map(trace => trace.from)))
const storageFirst = process.env.ICEPI_PHASE_ORDER === "storage-first"
export const ddrPhaseIndex = storageFirst ? 1 : 0
export const storagePhaseIndex = storageFirst ? 0 : 1
console.log("PLANE_GROUPS", drops.map(part => [part.name, part.traces.length]), "DDR_INDEX", ddrPhaseIndex)
export function IcePiPowerFanout() {
  return <>{drops.map((part, index) => {
    const phaseIndex = index + 2
    return <Fragment key={part.name}>
      <autoroutingphase name={`${part.name} power fanout`} phaseIndex={phaseIndex}
        autorouter="fanout" fanoutPourNetMap={planeNets}
        connections={part.traces.map(trace => trace.name)} />
      {part.traces.map(trace =>
        <trace key={trace.from} {...trace} routingPhaseIndex={phaseIndex} />
      )}
    </Fragment>
  })}</>
}
