import { IcePiPowerFanout, planeDropPins, ddrPhaseIndex, firstSignalPhaseIndex } from "./icepi-power-fanout"
import { IcePiDdrRouting } from "./icepi-ddr-routing"
import { IcePiSbcPart } from "./icepi-sbc-part"
import { icePiDdrSource, icePiSbcLayout } from "./icepi-sbc-source"

const ddrNetNames = new Set(
  icePiDdrSource.traces.map((trace) => trace.nativeNet),
)
const { parts, nets, pours, outline, rules, silkscreens } = icePiSbcLayout

const packages = parts.filter(part=>/bga/i.test(part.footprint))
const signalNets = nets.filter(n=>n.pins.length > 1 && !ddrNetNames.has(n.name) && !n.name.startsWith("+") && n.name !== "GND" && n.name !== "/H3/AGND")
function getInterface(n) {
  if (!n.pins.some(pin => packages.some(p => pin.startsWith("."+p.name+" ")))) return "Peripheral signals"
  if (/^\/H3\/(?:SD_|(?:~\{)?eMMC_)/.test(n.name)) return "SD and eMMC"
  for (const [group, regex] of [
    ["Oscillators",/X24M|X32K/], ["Audio",/AUDIO/], ["Ethernet",/EPHY/], ["USB",/USB_/],
    ["Wireless",/SDIO_|BT_|WL_|WIFI_/], ["HDMI",/GPDI/], ["GPIO",/GPIO/],
  ]) if (regex.test(n.name)) return group
  return "Control signals"
}
const order=process.env.ICEPI_IO_ORDER==="processor-first"
 ? ["SD and eMMC","HDMI","GPIO","Wireless","Control signals","USB","Ethernet","Oscillators","Audio","Peripheral signals"]
 : ["SD and eMMC","Peripheral signals","Oscillators","Audio","Ethernet","USB","Wireless","HDMI","GPIO","Control signals"]
const phases=(process.env.IO_SCHEDULE==="all-remaining"?[]:order).map(name=>({name,nets:signalNets.filter(n=>getInterface(n)===name)})).filter(p=>p.nets.length)
const phaseByNet=new Map(phases.flatMap((p,i)=>p.nets.map(n=>[n.name,(process.env.IO_SCHEDULE==='storage-before-supply' && i===0 ? ddrPhaseIndex+1 : firstSignalPhaseIndex+i+(process.env.IO_SCHEDULE==='storage-before-supply'?1:0))] as const)))

/** The complete four-layer CM0 PCB, placed in board-world mm, +X right, +Y up.
 * DDR routes first. Core routes the remaining nets and fills the original power planes.
 */
export function IcePiSbc() {
  return (
    <board
      title="iCE/Pi CM0 SBC"
      layers={4}
      fabricatorPreset="jlcpcb_standard"
      thickness="1.6mm"
      width={85}
      height={56}
      outline={outline}
      minTraceWidth={rules.min_track_width}
      minViaPadDiameter={rules.min_via_diameter}
      minViaHoleDiameter={rules.min_through_hole_diameter}
      minTraceToPadEdgeClearance={rules.min_clearance}
      minViaEdgeToPadEdgeClearance={rules.min_clearance}
      minBoardEdgeClearance={rules.min_copper_edge_clearance}
      minTraceToHoleEdgeClearance={rules.min_hole_clearance}
      minViaHoleEdgeToViaHoleEdgeClearance={rules.min_hole_to_hole}
      minPlatedHoleDrillEdgeToDrillEdgeClearance={rules.min_hole_to_hole}
      routeRemaining
      isViaInPadAllowed={false}
      schematicDisabled
    >
      {parts.map((part) => (
        <IcePiSbcPart key={part.name} part={part} />
      ))}
      <IcePiDdrRouting source={icePiDdrSource} phaseIndex={ddrPhaseIndex} />
      <IcePiPowerFanout />
      {phases.map((p,i)=><autoroutingphase key={p.name} name={p.name}
        phaseIndex={firstSignalPhaseIndex+i} connections={p.nets.flatMap(n=>n.pins)} autorouter="auto_local" />)}
      {nets
        .filter((net) => !ddrNetNames.has(net.name))
        .map((net) => (
          <net
            key={net.name}
            name={net.selectorName}
            routingPhaseIndex={phaseByNet.get(net.name)}
            connectsTo={net.pins.filter((pin) => !planeDropPins.has(pin))}
            nominalTraceWidth={net.width}
            isGroundNet={net.name === "GND" || net.name === "/H3/AGND"}
            isPowerNet={net.name.startsWith("+")}
          />
        ))}
      {pours.map((pour, index) => (
        <copperpour
          key={index}
          layer={pour.layer}
          connectsTo={`net.${pour.selectorName}`}
          outline={pour.outline}
          clearance={pour.clearance}
          minWidth={pour.minWidth}
          boardEdgeMargin={rules.min_copper_edge_clearance}
        />
      ))}
      {silkscreens.map((silkscreen, index) => (
        <silkscreengraphic
          key={index}
          layer={silkscreen.layer}
          pcbX={silkscreen.x}
          pcbY={silkscreen.y}
          width={silkscreen.width}
          height={silkscreen.height}
          imageUrl={`data:image/svg+xml;base64,${silkscreen.svg}`}
        />
      ))}
    </board>
  )
}
