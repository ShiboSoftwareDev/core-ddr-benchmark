import {readFileSync,writeFileSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
const path="../previous/after.json.gz",tracks=JSON.parse(gunzipSync(readFileSync(path)).toString()),used=new Set(),reserved=new Set(tracks.map(t=>t.pcb_trace_id))
let repaired=0
for(const t of tracks){
 const id=t.pcb_trace_id
 if(used.has(id)){
  let next
  do{next=id+"-additional-"+ ++repaired}while(reserved.has(next))
  t.pcb_trace_id=next;reserved.add(next)
 }
 used.add(t.pcb_trace_id)
}
if(used.size!==tracks.length)throw Error("Trace identity collision")
console.log("RETAINED_ALL_COPPER",tracks.length,"additional generated trace IDs",repaired)
writeFileSync(path,gzipSync(JSON.stringify(tracks)))
