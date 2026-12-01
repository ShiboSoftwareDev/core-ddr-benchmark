import {readFileSync,mkdirSync,writeFileSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {FanoutSolver} from "../fanout/lib/fanout-solver"
const args=JSON.parse(gunzipSync(readFileSync("fresh/fanout-1.json.gz")).toString())
const solver=new FanoutSolver(...args)
solver.solve()
if(!solver.solved)throw Error(String(solver.error))
const result=solver.getOutput()
if(!result.validation.valid)throw Error(JSON.stringify(result.validation))
console.log("NATIVE_COMPLETE",JSON.stringify({routed:result.validation.brokenOutConnectionCount,expected:args[0].connections.length,validation:result.validation,stats:solver.stats,assignments:solver.attempts.length}))
mkdirSync("calculated",{recursive:true})
writeFileSync("calculated/fanout.json.gz",gzipSync(JSON.stringify(result.simpleRouteJson)))
