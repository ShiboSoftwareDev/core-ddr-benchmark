import {readFileSync,writeFileSync} from "node:fs"
const path="bus-solver/lib/routed-bus-lengths/routed-bus-length-solver.ts"
let s=readFileSync(path,"utf8")
if(process.env.VARIANT.startsWith("single-group")){
  const first=s.indexOf("    const pending = this.unmatched(windows, copper)")
  const end=s.indexOf("    // Widen only router-owned", first)
  if(first<0 || end<first) throw Error("initial group search moved")
  s=s.slice(0,first)+s.slice(end)
  s=s.replace('import { rerouteBlockingCarriers } from "./reroute-blocking-carriers"\n',"")
}
if(process.env.VARIANT==="single-group-and-width") {
  const start=s.indexOf("    for (const refine of [false, true])",s.indexOf("// Widen only"))
  const end=s.indexOf("    const unmatched = ",start)
  if(start<0 || end<start) throw Error("width pass moved")
  s=s.slice(0,start)+s.slice(end)
  s=s.replace('import { fitNominalCarrier } from "./fit-nominal-carrier"\n',"")
}
writeFileSync(path,s)
if(process.env.VARIANT==="wide-bend-preference"){
  const tune="bus-solver/lib/smooth-length-tuning.ts"
  let text=readFileSync(tune,"utf8")
  const old="            ? maximumTeeth"
  if(!text.includes(old))throw Error("packing choice moved")
  text=text.replace(old,"            ? Math.max(1, Math.ceil(delta / (12 * width)))")
  writeFileSync(tune,text)
}
