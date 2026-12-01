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
    traces: nets.filter(net => hasPlane.has(net.selectorName) && (net.name !== "GND" || part.name === "U2")).flatMap(net =>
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
const supply = nets.find(net=>net.name === "+1V5")!
const supplyDrops = drops.flatMap(part=>part.traces.filter(t=>t.to==="net."+supply.selectorName))
const cpuSupply = process.env.MEMORY_SUPPLIES === "cpu-supply" ? supplyDrops.filter(t=>t.from.startsWith(".U1 ")) : []
const ground=nets.find(net=>net.name==="GND")!
const ramGround=drops.flatMap(part=>part.traces.filter(t=>t.to==="net."+ground.selectorName))
const jointGround=process.env.RAM_GROUND==="with-memory"?ramGround:[]
const firstGround=process.env.RAM_GROUND==="before-memory"?ramGround:[]
const early = new Set(cpuSupply)
export const memorySupplyTraces = [...supplyDrops.filter(t=>!early.has(t)),...jointGround]
export const memoryPlanes = planeNets
export const ddrPhaseIndex = Number(cpuSupply.length>0)+Number(firstGround.length>0)
const allSupply = new Set([...supplyDrops,...ramGround])
const later = drops.map(p=>({...p,traces:p.traces.filter(t=>!allSupply.has(t))})).filter(p=>p.traces.length)
const phases=[...(firstGround.length?[{name:"DDR ground fanout",index:0,traces:firstGround}]:[]),...(cpuSupply.length?[{name:"CPU memory supply",index:Number(firstGround.length>0),traces:cpuSupply}]:[]),...later.map((p,i)=>({name:p.name+" supply fanout",index:ddrPhaseIndex+1+i,traces:p.traces}))]
export const planeDropPins = new Set(
  [...phases.flatMap(phase => phase.traces), ...memorySupplyTraces].map(trace => trace.from),
)
export const firstSignalPhaseIndex=ddrPhaseIndex+1+later.length
export function IcePiPowerFanout(){
 return <>{phases.map(p=><Fragment key={p.index}>
  <autoroutingphase name={p.name} phaseIndex={p.index} autorouter="fanout" fanoutPourNetMap={planeNets} connections={p.traces.map(t=>t.name)} />
  {p.traces.map(t=><trace key={t.name} {...t} routingPhaseIndex={p.index}/>)}
 </Fragment>)}{memorySupplyTraces.map(t=><trace key={t.name} {...t} routingPhaseIndex={ddrPhaseIndex}/>)}</>
}
