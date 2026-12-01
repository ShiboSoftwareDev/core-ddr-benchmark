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
const supply = nets.find(net=>net.name === "+1V5")!
const supplyDrops = drops.flatMap(part=>part.traces.filter(t=>t.to==="net."+supply.selectorName))
const cpuSupply = process.env.MEMORY_SUPPLIES === "cpu-supply" ? supplyDrops.filter(t=>t.from.startsWith(".U1 ")) : []
const early = new Set(cpuSupply)
export const memorySupplyTraces = supplyDrops.filter(t=>!early.has(t))
export const memoryPlanes = planeNets
export const ddrPhaseIndex = cpuSupply.length?1:0
const allSupply = new Set(supplyDrops)
const ground = "net."+nets.find(n=>n.name==="GND")!.selectorName
const later = [false,true].flatMap(isGround=>drops.map(p=>({...p,name:p.name+(isGround?" ground":" supply"),traces:p.traces.filter(t=>!allSupply.has(t)&&(t.to===ground)===isGround)})).filter(p=>p.traces.length))
const phases=[...(cpuSupply.length?[{name:"CPU memory supply",index:0,traces:cpuSupply}]:[]),...later.map((p,i)=>({name:p.name+" supply fanout",index:ddrPhaseIndex+1+i,traces:p.traces}))]
export const firstSignalPhaseIndex=ddrPhaseIndex+1+later.length
export function IcePiPowerFanout(){
 return <>{phases.map(p=><Fragment key={p.index}>
  <autoroutingphase name={p.name} phaseIndex={p.index} autorouter="fanout" fanoutPourNetMap={planeNets} connections={p.traces.map(t=>t.name)} />
  {p.traces.map(t=><trace key={t.name} {...t} routingPhaseIndex={p.index}/>)}
 </Fragment>)}{memorySupplyTraces.map(t=><trace key={t.name} {...t} routingPhaseIndex={ddrPhaseIndex}/>)}</>
}
