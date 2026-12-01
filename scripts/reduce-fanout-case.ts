import {mkdirSync,readFileSync,writeFileSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {FanoutSolver} from "../fanout/lib/fanout-solver"
import {routeBusAlternatives} from "../fanout/lib/route-bus"
import {routePlaneBusThroughVacantSite} from "../fanout/lib/route-bus/route-plane-bus-through-vacant-site"
import {planIsClearOfPlans} from "../fanout/lib/route-bus/plan-mutual-clearance"
import {selectCompatibleCandidates} from "../fanout/lib/select-compatible-candidates"
import {buildOutputSimpleRouteJson} from "../fanout/lib/build-output"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const args=read("fresh/fanout-1.json.gz")
const original=new FanoutSolver(...args),seed=Number(process.env.SEED),size=Number(process.argv[2])
const source=original.preparedBuses.find(b=>b.busId.endsWith("_"+seed)&&b.termination.type==="boundary").connections[0].sourcePoint;
const closest=original.preparedBuses.map(b=>{const p=b.connections[0].sourcePoint;return {bus:b,d:Math.hypot(source.x-p.x,source.y-p.y)}}).sort((a,b)=>a.d-b.d).slice(0,size);
const selected=new Set(closest.flatMap(b=>b.bus.connections.map(c=>c.connection.name)))
const filterBuses=buses=>buses?.filter(b=>b.connectionNames.every(n=>selected.has(n)))
const srjSubset={...args[0],connections:args[0].connections.filter(c=>selected.has(c.name)),buses:filterBuses(args[0].buses)}
const options={...args[1],maxLayerCombinations:Number(process.env.BUDGET),buses:filterBuses(args[1]?.buses)}
const limits=options.sharedBoundary??srjSubset.bounds;
srjSubset.obstacles=srjSubset.obstacles.filter(o=>o.center.x+o.width/2>=limits.minX-1&&o.center.x-o.width/2<=limits.maxX+1&&o.center.y+o.height/2>=limits.minY-1&&o.center.y-o.height/2<=limits.maxY+1)
console.log("START_REDUCTION",JSON.stringify({seed,size,options:Object.keys(options),srj:Object.keys(srjSubset),firstBus:options.buses?.[0],obstacles:srjSubset.obstacles.length}))
const s=new FanoutSolver(srjSubset,options)
const seen=new WeakSet(),pool=new Map()
function add(route){
 if(!route||seen.has(route))return
 seen.add(route)
 const plans=pool.get(route.busId)??new Map()
 const key=JSON.stringify(route.trace.route)
 if(!plans.has(key)&&plans.size<100)plans.set(key,route)
 pool.set(route.busId,plans)
}
const set=s.setInProgressPlans
s.setInProgressPlans=function(step){for(const plan of step.plans??[])add(plan);return set.call(this,step)}
s.solve()
const buses=s.preparedBuses,config=s.config,srj=s.routingSrj,best=s.bestAttempt
if(s.solved||!best){console.log("REDUCTION",JSON.stringify({seed,size,baseline:s.solved}));process.exit(0)}
for(const plan of best.plans)add(plan)
console.log("NATIVE_DOMAINS",JSON.stringify({pins:buses.length,connected:best.plans.length,failed:best.summary.failedBusIds,domains:buses.map(b=>[b.busId,b.termination.type,pool.get(b.busId)?.size??0])}).slice(0,9400))
const m=new WeakMap()
const compatible=(first,second)=>planIsClearOfPlans({plan:first,otherPlans:[second],srj,allowSameNetMerges:!!config.allowSameNetMerges,allowSameNetPlaneMerges:true,clearance:config.clearance,segmentIndexes:m})
const byId=new Map(buses.map((b,i)=>[b.busId,i]))
const solve=()=>selectCompatibleCandidates({candidateSets:buses.map(b=>[...pool.get(b.busId)?.values()??[]]),areCompatible:compatible,maximumSearchStates:25000})
function evaluate(result,pass){
 let valid=false
 if(result.selection){
  const plans=s.normalizeCompletePlanCorners(result.selection)
  if(plans){const out=buildOutputSimpleRouteJson({inputSrj:s.inputSrj,plans,layerNames:config.layerNames});const check=s.validateCompletePlans(plans,out);valid=check.valid
   console.log("FULL_FANOUT_VALIDATION",JSON.stringify(check).slice(0,1700))
   if(valid){mkdirSync("calculated",{recursive:true});writeFileSync("calculated/full-fanout.json.gz",gzipSync(JSON.stringify(out)))}
  }
 }
 console.log("SELECTION",JSON.stringify({pass,valid,states:result.searchStates,domains:result.emptyDomainIndices.map(i=>buses[i].busId),involved:result.conflictDomainIndices.map(i=>buses[i].busId)}))
 return valid
}

const result=solve()
const fixed=evaluate(result,"reduced")
console.log("REDUCTION",JSON.stringify({seed,size,baseline:s.solved,fixed,previouslyConnected:best.plans.length}))
if (fixed) {
 writeFileSync("calculated/case-"+size+".json",JSON.stringify({srj:srjSubset,options}))
 writeFileSync("calculated/index-"+size+".json",JSON.stringify(closest.map(i=>i.bus.busId)))
}
