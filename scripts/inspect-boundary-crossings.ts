import {createPreloadedPortValidator} from "../lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/createPreloadedPortValidator"
export function adjustCrowdedBoundaries(nodes,pipeline){
  const srj=pipeline.srjWithPointPairs, map=pipeline.connMap
  const spacing=srj.minTraceWidth+(srj.minTraceToPadEdgeClearance??0)
  const clearWire=createPreloadedPortValidator({srj,connMap:map,traceWidth:srj.minTraceWidth,viaDiameter:pipeline.viaDiameter})
  const segments=pipeline.preloadedTraceGraphSolver.getOutput(), side=new Map()
  for(const segment of segments)for(const p of segment.portPoints)side.set(p.segmentPortPointId,segment)
  const points=new Map(),physical=new Map()
  for(const node of nodes)for(const p of node.portPoints){if(!p.portPointId)continue;points.set(p.portPointId,p)}
  const root=p=>map.getNetConnectedToId(p.rootConnectionName??p.connectionName)??p.rootConnectionName??p.connectionName
  const nearby=(p,q)=>p.z===q.z && p.portPointId!==q.portPointId && root(p)!==root(q)
  const allocated=[...points.values()]
  const getSide=p=>side.get(p.portPointId?.replace(/::\d+$/,""))
  function padClear(p){
    const layer=["top","inner1","inner2","bottom"][p.z], gap=srj.minTraceWidth/2+(srj.minTraceToPadEdgeClearance??0)
    return !srj.obstacles.some(o=>{
      if(!o.layers.includes(layer)||o.isCopperPour||o.connectedTo.some(id=>(map.getNetConnectedToId(id)??id)===root(p)))return false
      const dx=p.x-o.center.x,dy=p.y-o.center.y,r=Math.max(o.width,o.height)
      if(Math.abs(dx)>r+gap||Math.abs(dy)>r+gap)return false
      if(o.shape==="circle")return Math.hypot(dx,dy)<o.width/2+gap-1e-8
      const turn=(o.ccwRotationDegrees??0)*Math.PI/180
      return Math.hypot(Math.max(0,Math.abs(dx*Math.cos(turn)+dy*Math.sin(turn))-o.width/2),Math.max(0,Math.abs(-dx*Math.sin(turn)+dy*Math.cos(turn))-o.height/2)) < gap-1e-8
    })
  }
  function options(p){
    const seg=getSide(p)
    if(!seg||p.pcb_port_id)return []
    const dx=seg.end.x-seg.start.x,dy=seg.end.y-seg.start.y,L=Math.hypot(dx,dy)
    if(!L)return []
    const close=allocated.filter(q=>nearby(p,q)&&Math.max(seg.start.x,seg.end.x)+spacing>q.x&&Math.min(seg.start.x,seg.end.x)-spacing<q.x&&Math.max(seg.start.y,seg.end.y)+spacing>q.y&&Math.min(seg.start.y,seg.end.y)-spacing<q.y)
    const ts=new Set([0.001,0.25,0.5,0.75,0.999])
    for(const q of close){
      const along=((q.x-seg.start.x)*dx+(q.y-seg.start.y)*dy)/L
      const perp=Math.abs((q.x-seg.start.x)*dy-(q.y-seg.start.y)*dx)/L
      if(perp>=spacing)continue
      const shift=Math.sqrt(spacing**2-perp**2)+1e-7
      ts.add((along-shift)/L);ts.add((along+shift)/L)
    }
    return [...ts].filter(t=>t>=0&&t<=1).map(t=>({...p,x:seg.start.x+t*dx,y:seg.start.y+t*dy})).filter(r=>clearWire(r)&&padClear(r)&&close.every(q=>Math.hypot(r.x-q.x,r.y-q.y)>=spacing-1e-8))
  }
  let count=0,moved=0,missing=0
  for(let i=0;i<allocated.length;i++){
    const p=allocated[i]
    for(let k=0;k<i;k++){
      const q=allocated[k]
      if(p.z!==q.z||Math.abs(p.x-q.x)>=srj.minTraceWidth||Math.abs(p.y-q.y)>=srj.minTraceWidth)continue
      if(!nearby(p,q)||Math.hypot(p.x-q.x,p.y-q.y)>=srj.minTraceWidth-1e-8)continue
      const ops=[...options(p),...options(q)].sort((a,b)=>{const d=r=>{const v=points.get(r.portPointId);return Math.hypot(v.x-r.x,v.y-r.y)};return d(a)-d(b)})
      const target=ops[0]
      if(count++<8||[p,q].some(r=>r.portPointId?.startsWith("ce42057_"))){
        const info=r=>[r.portPointId,r.connectionName,[r.x,r.y],getSide(r)?.start,getSide(r)?.end]
        console.log("PORT_SPANS",JSON.stringify({pair:[info(p),info(q)],legalCandidates:ops.length,nearest:target&&[target.x,target.y]}))
      }
      if(!target){missing++;continue}
      if(process.env.MODE!=="move")continue
      const old=points.get(target.portPointId);old.x=target.x;old.y=target.y
      physical.set(target.portPointId,target);moved++
    }
  }
  function update(p){const q=physical.get(p.portPointId);if(q){p.x=q.x;p.y=q.y}}
  for(const n of nodes){n.portPoints.forEach(update);n.portPointsInPairs?.forEach(pair=>pair.forEach(update))}
  console.log("PORT_SPAN_REPORT",JSON.stringify({pairs:count,missing,moved}))
}
