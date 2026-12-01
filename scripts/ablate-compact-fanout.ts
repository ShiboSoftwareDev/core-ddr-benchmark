import {input,options} from "../tests/fixtures/small-icepi-field"
import raw from "../tests/fixtures/compact-fanout-case.json"
import {FanoutSolver} from "../lib/fanout-solver"
import {getSvgFromGraphicsObject} from "graphics-debug"
import {gzipSync} from "node:zlib"
for(const [name,srj,spec] of [["named",input,options],["captured",raw.srj,raw.options]]){
 const s=new FanoutSolver(srj,spec),start=performance.now();s.solve()
 const count=Math.max(...s.attempts.map(a=>a.routedConnectionCount)),validation=s.solved?s.getOutput().validation:null
 const graphics=s.visualize()
 console.log("SNAPSHOT_CASE",JSON.stringify({name,mode:process.env.MODE,count,solved:s.solved,validation,error:s.error,ms:Math.round(performance.now()-start)}))
 const svg=getSvgFromGraphicsObject(graphics,{backgroundColor:"white"})
 console.log("DEMO_SVG",name,gzipSync(svg).toString("base64"))
}
