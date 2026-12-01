import { isPointInsidePolygon } from "@tscircuit/math-utils"
import { IcePiSbcPart } from "./icepi-sbc-part"
import { icePiSbcLayout, type IcePiFootprint } from "./icepi-sbc-source"

const { parts, nets, pours } = icePiSbcLayout
const mode = process.env.ICEPI_FANOUT
const memoryAndStorage = mode !== "integrated-lanes"
const isWrapped = (part: IcePiFootprint) => mode !== "integrated-lanes" && (part.name === "U1" || part.name === "U2")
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
    width={extent("x") + 4.8} height={extent("y") + 4.8} autorouter={mode === "boundary-and-lanes" ? "fanout" : "dogbone"}
    fanoutPourNetMap={planeNets} fanoutRoutingLayers={mode === "boundary-and-lanes" ? ["top","inner1","inner2","bottom"] : ["bottom"]}>
    <IcePiSbcPart part={{...part, x:0, y:0}}/>
    {drops.filter(t => t.part === part.name).map(t => <trace key={t.from} from={t.from} to={t.to}/>)}
  </fanout>
}
