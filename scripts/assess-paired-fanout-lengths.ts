import {mkdirSync,readFileSync,writeFileSync} from "node:fs"
import {gunzipSync,gzipSync} from "node:zlib"
import {buildOutputSimpleRouteJson} from "../fanout/lib/build-output"
import {FanoutSolver} from "../fanout/lib/fanout-solver"
import {planIsClearOfPlans} from "../fanout/lib/route-bus/plan-mutual-clearance"
import {routeBusAlternatives} from "../fanout/lib/route-bus"
import {selectCompatibleCandidates} from "../fanout/lib/select-compatible-candidates"
const read=n=>JSON.parse(gunzipSync(readFileSync("fresh/"+n+".json.gz")).toString())
const input=read("phase-3-input")
const ports=new Map(input.connections.flatMap(c=>c.pointsToConnect.filter(p=>p.pointId).map(p=>[p.pointId,c.name])))
const hard=new Map(input.connections.map(c=>[c.name,Math.min(...input.buses.filter(b=>b.connectionNames.includes(c.name)).map(b=>b.maxLength??Infinity))]))
const profiles=[]
for(const i of [1,2]){
 const args=read("fanout-"+i),s=new FanoutSolver(...args), domains=new Map()
 const sources=new Map()
 for(const b of s.preparedBuses){
  const conn=b.connections[0].connection
  const point=conn.pointsToConnect.find(p=>ports.has(p.pointId))
  domains.set(b.busId,new Map());sources.set(b.busId,point&&ports.get(point.pointId))
 }
 const add=p=>{const d=domains.get(p.busId),key=JSON.stringify([p.trace.route,p.planeEndpointTrace?.route]);if(!d.has(key))d.set(key,p)}
 s.solve();const seen=new Set()
 for(const {plans} of s.routingPrefixCache.values())for(const p of plans)if(!seen.has(p)){seen.add(p);add(p)}
 for(const p of s.bestAttempt?.plans??[])add(p)
 const profile={domains,sources,s,add}
 profiles.push(profile)
 console.log("PACKAGE_DOMAINS",i,s.preparedBuses.length,[...domains.values()].reduce((n,d)=>n+d.size,0))
}
const span=(a,b)=>a.length+b.length+Math.hypot(a.exitPoint.x-b.exitPoint.x,a.exitPoint.y-b.exitPoint.y)
function assess(pass){
 const groups=profiles.flatMap((o,side)=>[...o.domains].map(([id,d])=>[...d.values()].map(plan=>({plan,side,net:o.sources.get(id)}))))
 const byNet=new Map()
 for(const d of groups){if(!d[0]?.net)continue;const {net,side}=d[0];const sides=byNet.get(net)??[[],[]];sides[side]=d;byNet.set(net,sides)}
 const failed=[]
 for(const [net,[a,b]] of byNet){
  const mm=Math.min(...a.map(p=>Math.min(...b.map(q=>span(p.plan,q.plan)))))
  if(mm>hard.get(net))failed.push({net,mm,max:hard.get(net),sides:[a.length,b.length]})
 }
 console.log("PAIRED_BOUNDS",JSON.stringify({pass,count:byNet.size,impossible:failed.length,failed}).slice(0,5400))
 if(failed.length)return failed.map(f=>f.net)
 const indexes=[new WeakMap(),new WeakMap()]
 const sel=selectCompatibleCandidates({candidateSets:groups,maximumSearchStates:25000,areCompatible:(a,b)=>{
  if(a.side!==b.side)return !a.net||a.net!==b.net||(span(a.plan,b.plan)<=hard.get(a.net) && (process.env.AGREEMENT!=="layer" || a.plan.targetLayer===b.plan.targetLayer))
  const s=profiles[a.side].s
  return planIsClearOfPlans({plan:a.plan,otherPlans:[b.plan],srj:s.routingSrj,allowSameNetMerges:s.config.allowSameNetMerges,allowSameNetPlaneMerges:true,clearance:s.config.clearance,segmentIndexes:indexes[a.side]})
 }})
 console.log("PAIR_SELECTION",JSON.stringify({pass,solved:!!sel.selection,states:sel.searchStates,conflicts:sel.conflictDomainIndices.map(i=>groups[i]?.[0]?.net)}))
 if(sel.selection) {
   const output=structuredClone(input)
   const originals=new Map(output.traces.map(t=>[t.pcb_trace_id,t]))
   const nodes=new Map(output.connections.flatMap(c=>c.pointsToConnect.filter(p=>p.pointId).map(p=>[p.pointId,p])))
   let sameLayer=0
   const routeLayers=new Map()
   for(const [side,o] of profiles.entries()){
    const plans=o.s.normalizeCompletePlanCorners(sel.selection.filter(v=>v.side===side).map(v=>v.plan))
    if(!plans)throw Error("corner normalization failed")
    const review=o.s.validateCompletePlans(plans,buildOutputSimpleRouteJson({inputSrj:o.s.inputSrj,plans,layerNames:o.s.config.layerNames}))
    console.log("VERIFY_PACKAGE",JSON.stringify(review).slice(0,1200))
    if(!review.valid)throw Error("local selected copper violates geometry")
    for(const p of plans){
     const trace=originals.get(p.trace.pcb_trace_id)
     if(!trace)throw Error("missing previously generated trace identity "+p.trace.pcb_trace_id)
     trace.route=p.trace.route
     const port=trace.connectsTo?.find(id=>nodes.has(id))
     if(port){Object.assign(nodes.get(port),{x:p.exitPoint.x,y:p.exitPoint.y,layer:p.targetLayer});const net=ports.get(port);if(routeLayers.get(net)===p.targetLayer)sameLayer++;routeLayers.set(net,p.targetLayer)}
    }
   }
   mkdirSync("calculated",{recursive:true});writeFileSync("calculated/bridge.json.gz",gzipSync(JSON.stringify(output)))
   console.log("BRIDGE_READY",JSON.stringify({copper:output.traces.length,signals:output.connections.length,sameLayer}))
 }
 return sel.selection?[]:sel.conflictDomainIndices.map(i=>groups[i]?.[0]?.net).filter(Boolean)
}
const missing=assess("native")
if(missing.length){
 for(const [side,o] of profiles.entries())for(const b of o.s.preparedBuses){
  const net=o.sources.get(b.busId)
  if(!missing.includes(net))continue
  const other=profiles[1-side].s.preparedBuses.find(bus=>profiles[1-side].sources.get(bus.busId)===net)
  if(!other)continue
  for(const direction of ["up","down","left","right"]){
   const bus={...b,direction,preferredExit:undefined,exitEdge:undefined}
   for(const layer of b.routableEscapeLayers??b.allowedLayers??o.s.config.escapeLayers){
    const params={...o.s.config,bus,srj:o.s.routingSrj,targetLayer:layer,acceptedPlans:[],allowSameNetPlaneMerges:true,staticClearanceCache:new Map()}
    for(const plans of routeBusAlternatives(params,8))for(const p of plans)o.add(p)
   }
  }
 }
 assess("alternative-legal-edges")
}
