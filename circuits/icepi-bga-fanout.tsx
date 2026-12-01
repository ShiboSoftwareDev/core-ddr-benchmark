import { IcePiSbcPart } from "./icepi-sbc-part"
import { icePiSbcLayout, icePiDdrSource, type IcePiFootprint } from "./icepi-sbc-source"
const planeNets = Object.fromEntries(
  (["inner1", "inner2"] as const).map(layer => [
    layer, [...new Set(icePiSbcLayout.pours.filter(p => p.layer === layer).map(p => p.selectorName))],
  ]),
)
const planeNames = new Set(Object.values(planeNets).flat())
const packagePrefixes = icePiSbcLayout.parts.filter(p=>/bga/i.test(p.footprint)).map(p=>"."+p.name+" ")
const ddrNames = new Map(icePiDdrSource.traces.map(trace=>[trace.nativeNet,trace.name]))
const narrow=process.env.ICEPI_FANOUT === "memory-and-storage"
function ownsPin(net,pin) {
  if(!packagePrefixes.some(prefix=>pin.startsWith(prefix)))return false
  if(!narrow)return true
  return ddrNames.has(net.name)||planeNames.has(net.selectorName)||net.name.startsWith("/H3/SD_")||net.name.includes("eMMC_")
}
export function isFanoutPin(net,pin) {return ownsPin(net,pin)}
export function IcePiBgaFanout({part}: {part: IcePiFootprint}){
  if(!/bga/i.test(part.footprint)) return <IcePiSbcPart part={part}/>
  const selected=icePiSbcLayout.nets.filter(n=>n.pins.length>1).flatMap(net=>
    net.pins.filter(pin=>pin.startsWith("."+part.name+" ")&&ownsPin(net,pin)).map(pin=>({
      name:part.name+"_"+pin.split(".").at(-1)+"_escape", from:pin,to:"net."+(ddrNames.get(net.name)??net.selectorName),
      ...(net.width?{nominalTraceWidth:net.width}:{}),
    })))
  console.log("EXPLICIT_SIGNAL_FANOUT",part.name,selected.length)
  return <fanout name={part.name+"_fanout"} pcbX={part.x} pcbY={part.y}
    padding={1} autorouter="fanout" fanoutPourNetMap={planeNets} fanoutRoutingLayers={["top","inner1","inner2","bottom"]}>
    <IcePiSbcPart part={{...part,x:0,y:0}} />
    {selected.map(trace=><trace key={trace.from} {...trace}/>)}
  </fanout>
}
