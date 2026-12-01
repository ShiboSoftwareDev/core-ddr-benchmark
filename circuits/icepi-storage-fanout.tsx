import { icePiSbcLayout } from "./icepi-sbc-source"
import { planeNets, storagePhaseIndex } from "./icepi-power-fanout"

const storageNets = icePiSbcLayout.nets.filter(net =>
  net.name.startsWith("/H3/SD_") || /\/H3\/(?:~\{)?eMMC_/.test(net.name),
)
export const storageNetNames = new Set(storageNets.map(net => net.name))
export function IcePiStorageFanout() {
  return <autoroutingphase
    name="H3 storage fanout"
    phaseIndex={storagePhaseIndex}
    autorouter="fanout"
    fanoutPourNetMap={planeNets}
    connections={storageNets.flatMap(net => net.pins.filter(pin => pin.startsWith(".U1 ")))}
  />
}
