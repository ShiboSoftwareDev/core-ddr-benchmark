import { Fragment } from "react"
import { isPointInsidePolygon } from "@tscircuit/math-utils"
import { icePiSbcLayout } from "./icepi-sbc-source"

const { parts, nets, pours } = icePiSbcLayout
const planeNets = Object.fromEntries(
  (["inner1", "inner2"] as const).map(layer => [
    layer, [...new Set(pours.filter(pour => pour.layer === layer).map(pour => pour.selectorName))],
  ]),
)
const hasPlane = new Set(Object.values(planeNets).flat())
const packages = parts.filter(part => /bga/i.test(part.footprint) && part.name !== "U2")
const drops = packages.map(part => {
  const prefix = `.${part.name} > .`
  return {
    name: part.name,
    traces: nets.filter(net => hasPlane.has(net.selectorName) && net.name !== "GND").flatMap(net =>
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
const supply = nets.find(net=>net.name === "+1V5")!
const controllerOnly = process.env.ICEPI_PHASE_ORDER === "controller-supply"
const early = drops.map(part=>({...part,traces:part.traces.filter(trace=>trace.to==="net."+supply.selectorName && (part.name==="U1" || !controllerOnly))})).filter(p=>p.traces.length)
const earlyTraces=new Set(early.flatMap(p=>p.traces))
const later = drops.map(part=>({...part,traces:part.traces.filter(t=>!earlyTraces.has(t))})).filter(p=>p.traces.length)
export const ddrPhaseIndex=early.length
const phases=[...early.map((p,i)=>({...p,index:i,label:"DDR supply"})),...later.map((p,i)=>({...p,index:early.length+1+i,label:"supply fanout"}))]
console.log("DECLARED_SUPPLIES",phases.map(p=>[p.name,p.label,p.traces.length,p.index]))
export function IcePiPowerFanout() {
  return <>{phases.map(part => <Fragment key={part.name+part.index}>
    <autoroutingphase name={`${part.name} ${part.label}`} phaseIndex={part.index} autorouter="fanout"
      fanoutPourNetMap={planeNets} connections={part.traces.map(trace => trace.name)} />
    {part.traces.map(trace => <trace key={trace.from} {...trace} routingPhaseIndex={part.index} />)}
  </Fragment>)}</>
}

export const firstSignalPhaseIndex = Math.max(ddrPhaseIndex,...phases.map(p=>p.index))+1
