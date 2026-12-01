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
// Reserve access to the controller's DDR I/O bank before routing its timing groups.
const controller = parts.find(part => part.name === "U1")!
const pinNets = new Map(nets.flatMap(net => net.pins.filter(pin => pin.startsWith(".U1 ")).map(pin => [pin,net.name] as const)))
const signalPads = controller.pads.flatMap(pad => {
  const net=pinNets.get(`.U1 > .${pad.pin}`)
  return net && !hasPlane.has(nets.find(n => n.name === net)!.selectorName) ?
    [{pad, ddr: net.startsWith("/DDR3/")}] : []
})
const ddrPads=signalPads.filter(p=>p.ddr).map(p=>p.pad)
const otherPads=signalPads.filter(p=>!p.ddr).map(p=>p.pad)
const nearest=(pad, candidates) => Math.min(...candidates.map(p=>Math.hypot(p.x-pad.x,p.y-pad.y)))
const controllerDrops=drops.find(part=>part.name==="U1")!
const bankFirst=controllerDrops.traces.filter(trace=>{
  const pad=controller.pads.find(p=>trace.from.endsWith("."+p.pin))!
  return nearest(pad,ddrPads)<=nearest(pad,otherPads)+1e-8
})
const earlySet = new Set(bankFirst)
const later=drops.map(part=>({...part,traces:part.traces.filter(trace=>!earlySet.has(trace))})).filter(p=>p.traces.length)
const storageFirst=process.env.ICEPI_PHASE_ORDER==="bank-storage-ddr"
export const storagePhaseIndex=storageFirst?1:2
export const ddrPhaseIndex=storageFirst?2:1
const phases=[{name:"H3 DDR bank",traces:bankFirst,index:0},...later.map((p,i)=>({...p,index:i+3}))]
console.log("BANK_POWER_GROUPS",phases.map(p=>[p.name,p.traces.length,p.index]))
export function IcePiPowerFanout() {
  return <>{phases.map(part => <Fragment key={part.name}>
    <autoroutingphase name={`${part.name} power fanout`} phaseIndex={part.index} autorouter="fanout"
      fanoutPourNetMap={planeNets} connections={part.traces.map(trace => trace.name)} />
    {part.traces.map(trace => <trace key={trace.from} {...trace} routingPhaseIndex={part.index} />)}
  </Fragment>)}</>
}
