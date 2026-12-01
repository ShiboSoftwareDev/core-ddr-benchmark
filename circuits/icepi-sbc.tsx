import { IcePiDdrRouting } from "./icepi-ddr-routing"
import { IcePiSbcPart } from "./icepi-sbc-part"
import { icePiDdrSource, icePiSbcLayout } from "./icepi-sbc-source"

const ddrNetNames = new Set(
  icePiDdrSource.traces.map((trace) => trace.nativeNet),
)
const { parts, nets, pours, outline, rules, silkscreens } = icePiSbcLayout
const packages = parts.filter(part => /bga/i.test(part.footprint))
const signalNets = nets.filter(net => net.pins.length > 1 && !ddrNetNames.has(net.name)
  && !net.name.startsWith("+") && net.name !== "GND" && net.name !== "/H3/AGND")
const reachesPackage = net => net.pins.some(pin => packages.some(part => pin.startsWith("."+part.name+" ")))
const isStorage = net => net.name.startsWith("/H3/SD_") || /\/H3\/(?:~\{)?eMMC_/.test(net.name)
const phases = [
  { name: "Peripheral signals", nets: signalNets.filter(net => !reachesPackage(net)) },
  { name: "Processor I/O", nets: signalNets.filter(net => reachesPackage(net) && !isStorage(net)) },
  { name: "SD and eMMC", nets: signalNets.filter(isStorage) },
]
const phaseByNet = new Map(phases.flatMap((phase, i) => phase.nets.map(net => [net.name,i+1] as const)))
console.log("SIGNAL_GROUPS",phases.map(p=>[p.name,p.nets.length]))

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
      <IcePiDdrRouting source={icePiDdrSource} />
      {phases.map((phase, index) => <autoroutingphase key={phase.name} name={phase.name}
        phaseIndex={index + 1} connections={phase.nets.map(net => net.selectorName)} autorouter="auto_local" />)}
      {nets
        .filter((net) => !ddrNetNames.has(net.name))
        .map((net) => (
          <net
            key={net.name}
            name={net.selectorName}
            routingPhaseIndex={phaseByNet.get(net.name)}
            connectsTo={net.pins}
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
