import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { getFullConnectivityMapFromCircuitJson } from "circuit-json-to-connectivity-map"
import { RootCircuit } from "tscircuit"
import { IcePiSbc } from "../circuits/icepi-sbc"
import { icePiSbcLayout } from "../circuits/icepi-sbc-source"

function getMissingConnections(circuit) {
  const source = circuit.filter(element => element.type.startsWith("source_"))
  const map = getFullConnectivityMapFromCircuitJson(source)
  const components = new Map(source.filter(e => e.type === "source_component").map(c => [c.source_component_id, c.name]))
  const ports = new Map(source.filter(e => e.type === "source_port").map(p => [
    "." + components.get(p.source_component_id) + " > .pin" + p.pin_number, p.source_port_id,
  ]))
  const nets = new Map(source.filter(e => e.type === "source_net").map(n => [n.name, n.source_net_id]))
  const missing = []
  for (const net of icePiSbcLayout.nets) {
    const wanted = map.getNetConnectedToId(nets.get(net.selectorName))
    for (const selector of net.pins) {
      const id = ports.get(selector)
      if (!id || !wanted || map.getNetConnectedToId(id) !== wanted) missing.push({net:net.name, selector, id})
    }
  }
  console.log("SOURCE_PIN_MEMBERSHIP",JSON.stringify({footprints:components.size,nets:nets.size,padMemberships:icePiSbcLayout.nets.reduce((n,v)=>n+v.pins.length,0),missing:missing.length,first:missing.slice(0,28)}))
  return missing
}
if (process.env.ARCHIVE) {
  getMissingConnections(JSON.parse(gunzipSync(readFileSync(process.env.ARCHIVE)).toString()))
} else {
  const circuit = new RootCircuit()
  circuit.on("autorouting:start", () => {
    const missing = getMissingConnections(circuit.getCircuitJson())
    process.exit(missing.length ? 1 : 0)
  })
  circuit.add(<IcePiSbc />)
  await circuit.renderUntilSettled()
  throw new Error("No autorouting start event")
}
