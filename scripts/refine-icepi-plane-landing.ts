import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs"
import { gzipSync, gunzipSync } from "node:zlib"
import { FanoutSolver } from "../fanout/lib/fanout-solver"
import { routeBus } from "../fanout/lib/route-bus"
import { routePlaneBusThroughVacantSite } from "../fanout/lib/route-bus/route-plane-bus-through-vacant-site"
import { routePlaneTerminatedBus } from "../fanout/lib/route-bus/route-plane-terminated-bus"
import { getPlanSegments, getPlanVias } from "../fanout/lib/route-bus/plan-copper"
import { getExistingPlaneVias } from "../fanout/lib/route-bus/get-existing-plane-vias"
import { connectionsShareElectricalNet, obstacleSharesElectricalNet } from "../fanout/lib/net-identity"
import { getAllRoutedTraceCopper } from "../fanout/lib/get-routed-trace-copper"
import { distancePointToObstacle, distancePointToSegment, distanceSegmentToObstacle, distanceSegmentToSegment } from "../fanout/lib/geometry"

const read=(s:string)=>JSON.parse(gunzipSync(readFileSync(s)).toString())
const capture=read("fresh/fanout-3.json.gz")
console.log("CAPTURE",capture.length,capture.map(x=>Object.keys(x??{})).map(a=>a.slice(0,15)))
const solver=new FanoutSolver(...capture)
solver.solve()
const best=solver.bestAttempt,config=solver.config,srj=solver.routingSrj
console.log("BASE_PLANE",best.plans.length,solver.preparedBuses.length,best.summary.failedBusIds)
const fixed=getAllRoutedTraceCopper(srj,config.allowBlindAndBuriedVias)
const byId=new Map(solver.preparedBuses.map(b=>[b.busId,b]))
const failed=best.summary.failedBusIds.map(id=>byId.get(id))
const common={...config,srj,allowSameNetMerges:true,allowSameNetPlaneMerges:true}
function route(bus,acceptedPlans){
  const params={...common,bus,acceptedPlans,targetLayer:bus.termination.layer,staticClearanceCache:new Map()}
  return routeBus(params)??routePlaneBusThroughVacantSite(params)
}
const independent=failed.map(bus=>[bus.busId,!!route(bus,[])])
console.log("PLANE_INDIVIDUAL",JSON.stringify(independent))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const near=(v,min,max,margin)=>v+margin>=min&&v-margin<=max
function searchPlane(bus,acceptedPlans){
  const con=bus.connections[0],p=con.sourcePoint,layer=con.sourceLayer,name=con.connection.name
  const {traceWidth,clearance,viaDiameter}=config
  const params={...common,bus,acceptedPlans,targetLayer:bus.termination.layer}
  const padSpacing=Math.min(bus.pitchX,bus.pitchY)
  const delta=padSpacing/4
  const radius=6*padSpacing
  const box={minX:Math.max(bus.sharedBoundary.minX,p.x-radius),maxX:Math.min(bus.sharedBoundary.maxX,p.x+radius),minY:Math.max(bus.sharedBoundary.minY,p.y-radius),maxY:Math.min(bus.sharedBoundary.maxY,p.y+radius)}
  const inside=(t)=>t.x>=box.minX-1e-9&&t.x<=box.maxX+1e-9&&t.y>=box.minY-1e-9&&t.y<=box.maxY+1e-9
  const own=(other)=>name===other||connectionsShareElectricalNet(srj,name,other)
  const pads=srj.obstacles.filter(o=>near(o.center.x,box.minX,box.maxX,o.width+0.6)&&near(o.center.y,box.minY,box.maxY,o.height+0.6))
  const trackPads=pads.filter(o=>o!==con.sourceObstacle && !o.connectedTo.includes(name)&&!obstacleSharesElectricalNet(srj,o,name)&&o.layers.includes(layer)&&dist(o.center,p)>1e-7)
  const copper=[...fixed,...acceptedPlans.map(plan=>({connectionName:plan.connectionName,segments:getPlanSegments(plan),vias:getPlanVias(plan)}))]
  const other=copper.filter(c=>!own(c.connectionName))
  const segments=other.flatMap(c=>c.segments).filter(s=>Math.max(s.start.x,s.end.x)+.7>=box.minX&&Math.min(s.start.x,s.end.x)-.7<=box.maxX&&Math.max(s.start.y,s.end.y)+.7>=box.minY&&Math.min(s.start.y,s.end.y)-.7<=box.maxY)
  const vias=other.flatMap(c=>c.vias).filter(v=>near(v.center.x,box.minX,box.maxX,1)&&near(v.center.y,box.minY,box.maxY,1))
  const allVias=copper.flatMap(c=>c.vias).filter(v=>near(v.center.x,box.minX,box.maxX,1)&&near(v.center.y,box.minY,box.maxY,1))
  const sourceSegs=segments.filter(s=>s.layer===layer)
  const sourceVias=vias.filter(v=>v.spanLayers.includes(layer))
  const existing=getExistingPlaneVias(params,con).filter(v=>inside(v.center))
  const nearPart=(a,b,c,size)=>near(c.x,Math.min(a.x,b.x),Math.max(a.x,b.x),size)&&near(c.y,Math.min(a.y,b.y),Math.max(a.y,b.y),size)
  const nearSeg=(a,b,s,size)=>!(Math.max(a.x,b.x)+size<Math.min(s.start.x,s.end.x)||Math.min(a.x,b.x)-size>Math.max(s.start.x,s.end.x)||Math.max(a.y,b.y)+size<Math.min(s.start.y,s.end.y)||Math.min(a.y,b.y)-size>Math.max(s.start.y,s.end.y))
  function clear(a,b){
    const seg={start:a,end:b,layer,width:traceWidth}
    if(trackPads.some(o=>nearPart(a,b,o.center,Math.max(o.width,o.height)+.4)&&distanceSegmentToObstacle(seg,o)<traceWidth/2+clearance-1e-8))return false
    if(sourceVias.some(v=>nearPart(a,b,v.center,v.diameter+.4)&&distancePointToSegment(v.center,a,b)<(v.diameter+traceWidth)/2+clearance-1e-8))return false
    return !sourceSegs.some(s=>nearSeg(a,b,s,s.width+.4)&&distanceSegmentToSegment(a,b,s.start,s.end)<(s.width+traceWidth)/2+clearance-1e-8)
  }
  const padMargins = pads.filter(o=>!o.isCopperPour).map(o=>({
    o, min: (o===con.sourceObstacle||o.connectedTo.includes(name)||obstacleSharesElectricalNet(srj,o,name))
      ? config.viaHoleDiameter/2 : viaDiameter/2+clearance,
  }))
  const viaMargins = allVias.map(v=>({ v, foreign:vias.includes(v) }))
  const viaMargin = (t) => {
    let g=Infinity
    for(const {o,min} of padMargins) g=Math.min(g,distancePointToObstacle(t,o)-min)
    for(const {v,foreign} of viaMargins) {
      const otherHole = v.holeDiameter??config.viaHoleDiameter
      const required = foreign ? (viaDiameter+v.diameter)/2+clearance
        : (config.viaHoleDiameter+otherHole)/2+(srj.minViaHoleEdgeToViaHoleEdgeClearance??0)
      g=Math.min(g,dist(t,v.center)-required)
    }
    for(const s of segments)g=Math.min(g,distancePointToSegment(t,s.start,s.end)-(viaDiameter+s.width)/2-clearance)
    return g
  }
  // Each distance is 1-Lipschitz: a cell whose centre misses the clearance
  // by more than its half diagonal contains no admissible drill centre.
  function searchCell(front,t,half){
    const gap=viaMargin(t)
    if(gap < -Math.SQRT2*half || !inside(t))return
    if(gap >= -1e-9 && clear(queue[front].p,t)){
      const plan=finish(front,t)
      if(plan)return plan
    }
    if(half < padSpacing/2048 || gap > Math.SQRT2*half) return
    const h=half/2
    const children=[[-h,-h],[h,-h],[-h,h],[h,h]].map(([x,y])=>({x:t.x+x,y:t.y+y}))
    children.sort((a,b)=>dist(a,p)-dist(b,p))
    for(const child of children){const plan=searchCell(front,child,h);if(plan)return plan}
  }
  const queue=[{p:{x:p.x,y:p.y},x:0,y:0,prev:-1}],seen=new Set(["0,0"])
  function finish(index,site){
    const steps=[site]
    for(let n=index;n>=0;n=queue[n].prev) {const v=queue[n].p;if(dist(v,steps.at(-1))>1e-8) steps.push(v)}
    steps.reverse()
    const path=[]
    for(const v of steps){while(path.length>=2){const [a,b]=path.slice(-2);const cross=Math.abs((b.x-a.x)*(v.y-b.y)-(b.y-a.y)*(v.x-b.x));if(cross>1e-9)break;path.pop()}path.push(v)}
    return routePlaneTerminatedBus({...params,fixedViaPointsByConnectionIndex:new Map([[con.connectionIndex,site]]),sourceEscapePaths:new Map([[con.connectionIndex,path]])})
  }
  for(let front=0;front<queue.length;front++){
    const v=queue[front]
    for(const via of existing){if(dist(v.p,via.center)>.51 || !clear(v.p,via.center)) continue
      const plan=finish(front,via.center);if(plan)return plan
    }
    if(process.env.SITES==="adaptive"){const plan=searchCell(front,v.p,delta/2);if(plan)return plan}
    else if(front&&viaMargin(v.p)>=-1e-9){const plan=finish(front,v.p);if(plan)return plan}
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const x=dx+v.x,y=dy+v.y,k=x+","+y
      if(seen.has(k))continue
      const next={x:p.x+x*delta,y:p.y+y*delta}
      if(!inside(next)||!clear(v.p,next))continue
      seen.add(k);queue.push({x,y,p:next,prev:front})
    }
  }
}
const hard = independent.filter(([id,clear])=>!clear).map(([id])=>id)
for(const id of hard){const bus=byId.get(id);const res=searchPlane(bus,[]);console.log("INDEPENDENT_GEOMETRY",id,!!res)}
const accepted=process.env.ORDER==="failed-first"?[]:[...best.plans]
const order=process.env.ORDER==="failed-first"?[...failed,...solver.preparedBuses.filter(b=>!failed.includes(b))]:failed
for(let pass=0;pass<3;pass++){
 const initial=accepted.length
 for(const bus of order){
   if(accepted.some(p=>p.busId===bus.busId))continue
   const direct=route(bus,accepted),plans=direct??searchPlane(bus,accepted)
   if(plans){accepted.push(...plans);console.log("PLANE_CONNECTED",bus.busId,direct?"existing":"grid",accepted.length)}
 }
 if(accepted.length===initial)break
}
const held=new Set(accepted.map(p=>p.busId));console.log("PLANE_END",JSON.stringify({connected:accepted.length,all:solver.preparedBuses.length,missing:solver.preparedBuses.filter(b=>!held.has(b.busId)).map(b=>b.busId)}))
mkdirSync("calculated",{recursive:true})
writeFileSync("calculated/assessed-plane-plans.json.gz",gzipSync(JSON.stringify(accepted)))
