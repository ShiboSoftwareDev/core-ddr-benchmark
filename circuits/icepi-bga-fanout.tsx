import { isPointInsidePolygon } from "@tscircuit/math-utils"
import { IcePiSbcPart } from "./icepi-sbc-part"
import { icePiSbcLayout, type IcePiFootprint } from "./icepi-sbc-source"

const { parts, nets, pours } = icePiSbcLayout
const planeNets = Object.fromEntries(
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
export function IcePiBgaFanout({ part }: { part: IcePiFootprint }) {
  const group = drops.find(group => group.name === part.name)
  if (!group) return <IcePiSbcPart part={part} />
  return <fanout name={`${part.name}_fanout`} pcbX={part.x} pcbY={part.y}
    padding={1} autorouter="fanout" fanoutPourNetMap={planeNets}
    fanoutRoutingLayers={["top", "inner1", "inner2", "bottom"]}>
    <IcePiSbcPart part={{ ...part, x: 0, y: 0 }} />
    {group.traces.map(trace => <trace key={trace.from} {...trace} />)}
  </fanout>
}
