import { IcePiSbcPart } from "./icepi-sbc-part"
import { icePiSbcLayout, type IcePiFootprint } from "./icepi-sbc-source"
const planeNets = Object.fromEntries(
  (["inner1", "inner2"] as const).map(layer => [
    layer, [...new Set(icePiSbcLayout.pours.filter(p => p.layer === layer).map(p => p.selectorName))],
  ]),
)
export function IcePiBgaFanout({part}: {part: IcePiFootprint}){
  if(!/bga/i.test(part.footprint)) return <IcePiSbcPart part={part} />
  const mode=process.env.ICEPI_FANOUT === "dogbone" ? "dogbone" : "fanout"
  return <fanout name={part.name+"_fanout"} pcbX={part.x} pcbY={part.y}
    padding={1} autorouter={mode} fanoutPourNetMap={planeNets} fanoutRoutingLayers={["top","inner1","inner2","bottom"]}>
    <IcePiSbcPart part={{...part,x:0,y:0}} />
  </fanout>
}
