import { isPointInsidePolygon } from "@tscircuit/math-utils"
import { getIcePiTraceName } from "./get-icepi-ddr-buses"
import { getDdrSkewGroups } from "./ddr-signals"
import { IcePiSbcPart } from "./icepi-sbc-part"
import { icePiSbcLayout, icePiDdrSource, type IcePiFootprint } from "./icepi-sbc-source"

const { parts, nets, pours } = icePiSbcLayout
const memoryAndStorage = false
const mode = process.env.ICEPI_FANOUT
const traces = new Map(icePiDdrSource.traces.map(t => [t.nativeNet, getIcePiTraceName(t.name)]))
const regions = mode === "bank-facing" ? getDdrSkewGroups(icePiDdrSource)
  .filter(g => !g.name.includes("DQS"))
  .map((g,i) => ({name:"DDR fanout "+i, connections:g.signals.map(s=>traces.get(s.name)!)})) :
  [...traces.values()].map((connection,i)=>({name:"DDR fanout "+i, connections:[connection]}))
export function IcePiFanoutBuses(){
  return <>{regions.map(b => <bus key={b.name} name={b.name} connections={b.connections} />)}</>
}
const isWrapped = (part: IcePiFootprint) => part.name === "U1" || part.name === "U2"
const planeNets = Object.fromEntries((["inner1","inner2"] as const).map(layer => [
  layer, [...new Set(pours.filter(p => p.layer === layer).map(p => p.selectorName))],
]))
const drops = parts.filter(isWrapped).flatMap(part => nets.flatMap(net => {
  if (part.name !== "U22" && net.name !== "+1V5") return []
  const prefix = "." + part.name + " > ."
  return net.pins.filter(pin => {
    if (!pin.startsWith(prefix)) return false
    const pad = part.pads.find(pad => pad.pin === pin.slice(prefix.length))
    return pad && pours.some(pour => pour.layer.startsWith("inner") && pour.selectorName === net.selectorName &&
      isPointInsidePolygon({ x: part.x + pad.x, y: part.y + pad.y }, pour.outline))
  }).map(from => ({part: part.name, from, to: "net." + net.selectorName}))
}))
const storage = nets.filter(net => net.name.startsWith("/H3/SD_") || /\/H3\/(?:~\{)?eMMC_/.test(net.name)).map(net => ({
  from: net.pins.find(pin => pin.startsWith(".U1 "))!,
  to: net.pins.find(pin => !pin.startsWith(".U1 "))!,
  net: net.selectorName,
})).filter(t => memoryAndStorage && t.from && t.to)
export const claimedPins = new Set([...drops.map(t => t.from), ...storage.flatMap(t => [t.from,t.to])])
export function IcePiStorageConnections() {
  return <>{storage.map(t => <trace key={t.net} name={t.net + "_endpoints"} path={[t.from,t.to,"net." + t.net]}/>)}</>
}
export function IcePiBgaFanout({part}: {part: IcePiFootprint}) {
  if (!isWrapped(part)) return <IcePiSbcPart part={part}/>
  const extent = (axis: "x" | "y") => {
    const pads=part.pads.filter(p=>p.pin)
    const radius=p=>(axis==="x"?p.width:p.height)/2
    return Math.max(...pads.map(p=>p[axis]+radius(p)))-Math.min(...pads.map(p=>p[axis]-radius(p)))
  }
  return <fanout name={part.name + "_fanout"} pcbX={part.x} pcbY={part.y}
    width={extent("x") + 4.8} height={extent("y") + 4.8} autorouter="fanout"
    busFanoutDirections={mode === "destination" ? undefined : Object.fromEntries(regions.map(b => [b.name,part.name === "U1" ? "topside_center" : "bottomside_center"]))}
    fanoutPourNetMap={planeNets} fanoutRoutingLayers={["top","inner1","inner2","bottom"]}>
    <IcePiSbcPart part={{...part, x:0, y:0}}/>
    {drops.filter(t => t.part === part.name).map(t => <trace key={t.from} from={t.from} to={t.to}/>)}
  </fanout>
}
