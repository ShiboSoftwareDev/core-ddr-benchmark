import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
import {gunzipSync} from "node:zlib"
import {CircuitJsonToKicadPcbConverter,CircuitJsonToKicadProConverter} from "circuit-json-to-kicad"
const circuit=JSON.parse(gunzipSync(readFileSync("fresh/circuit.json.gz")).toString())
mkdirSync("exported",{recursive:true})
const pcb=new CircuitJsonToKicadPcbConverter(circuit);pcb.runUntilFinished()
writeFileSync("exported/icepi.kicad_pcb",pcb.getOutputString())
const pro=new CircuitJsonToKicadProConverter(circuit,{projectName:"icepi",pcbFilename:"icepi.kicad_pcb",schematicFilename:"icepi.kicad_sch"});pro.runUntilFinished()
writeFileSync("exported/icepi.kicad_pro",pro.getOutputString())
