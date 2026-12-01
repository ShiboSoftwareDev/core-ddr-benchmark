import {readFileSync} from "node:fs"
import {gunzipSync} from "node:zlib"
import {getComponentDogboneViaSiteCandidates as sites,matchComponentDogboneViaSites as match} from "../fanout/lib/match-component-dogbone-via-sites"
const read=n=>JSON.parse(gunzipSync(readFileSync("fresh/"+n+".json.gz")).toString())
const input=read("phase-1-input")
const coords=a=>[...new Set(a.map(v=>Number(v.toFixed(6))))].sort((a,b)=>a-b)
const pitch=a=>Math.min(...a.slice(1).map((v,i)=>v-a[i]))
const connections=input.connections.map((connection,connectionIndex)=>{const sourcePoint=connection.pointsToConnect.find(p=>p.pcb_port_id);const sourceObstacle=input.obstacles.find(o=>o.componentId&&Math.hypot(o.center.x-sourcePoint.x,o.center.y-sourcePoint.y)<1e-6);return {connectionIndex,sourcePoint,sourceObstacle,sourceLayer:sourcePoint.layer,sourcePointIndex:0,connection,targetPoint:sourcePoint}})
const pads=input.obstacles.filter(o=>o.componentId===connections[0].sourceObstacle.componentId)
const xs=coords(pads.map(o=>o.center.x)),ys=coords(pads.map(o=>o.center.y))
const bus={componentId:pads[0].componentId,busId:"cpu",componentObstacles:pads,connections,xCoordinates:xs,yCoordinates:ys,pitchX:pitch(xs),pitchY:pitch(ys),direction:"down",termination:{type:"plane",layer:"bottom"},componentBounds:{minX:xs[0],maxX:xs.at(-1),minY:ys[0],maxY:ys.at(-1)},sharedBoundary:input.bounds}
const rules={traceWidth:input.minTraceWidth,viaDiameter:input.minViaPadDiameter,viaHoleDiameter:input.minViaHoleDiameter,clearance:Math.max(input.minTraceToPadEdgeClearance,input.minViaEdgeToPadEdgeClearance),holeToHoleClearance:input.minViaHoleEdgeToViaHoleEdgeClearance,additionalObstacles:input.obstacles}
for(const [mode,blocked] of [["physical",input.obstacles],["single-package",pads]]) {
 const options={...rules,additionalObstacles:blocked};const choices=sites([bus],options)
 const missing=connections.filter(c=>!choices.some(o=>o.connectionIndex===c.connectionIndex))
 const candidateRows=new Map(connections.map(c=>[c.connectionIndex,choices.filter(x=>x.connectionIndex===c.connectionIndex).map(x=>x.point)]))
 const use=new Map();
 function augment(i,seen){for(const point of candidateRows.get(i)??[]){const key=point.x.toFixed(5)+"/"+point.y.toFixed(5);if(seen.has(key))continue;seen.add(key);const previous=use.get(key);if(previous===undefined||augment(previous,seen)){use.set(key,i);return true}}return false}
 for(const c of connections)augment(c.connectionIndex,new Set())
 console.log("NATIVE_DOGBONE",JSON.stringify({mode,pads:pads.length,shape:pads[0],pitch:[bus.pitchX,bus.pitchY],pins:connections.length,sites:choices.length,individualMissing:missing.length,uniqueSiteMatching:use.size,examples:missing.slice(0,12).map(c=>[c.sourcePoint,c.sourceObstacle.shape,c.connection.netConnectionName,c.connection.name]),defaultSolved:!!match([bus],options)}).slice(0,8100))
}
