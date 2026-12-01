import {mkdirSync,readFileSync,readdirSync,writeFileSync} from "node:fs"
import {gzipSync,gunzipSync} from "node:zlib"
import {AutoroutingPipelineSolver9_PreloadedTraceGraph as Pipeline} from "@tscircuit/capacity-autorouter"
import {RoutedBusCopper} from "../bus-solver/lib/routed-bus-lengths/routed-bus-copper"
import {getCopperLayerNames} from "../bus-solver/node_modules/@tscircuit/fanout-solver"
import {signalWidth} from "../bus-solver/lib/repair-bus-dogbones"
const read=p=>JSON.parse(gunzipSync(readFileSync(p)).toString())
const files=readdirSync("fresh").filter(p=>p.match(/^phase-\d+-input/)).toSorted((a,b)=>+b.split("-")[1]-+a.split("-")[1])
const srj=read("fresh/"+(process.env.SAMPLE==="remaining"?"phase-3-input.json.gz":files[0]))
const circuit=read("fresh/circuit.json.gz")
const labels=new Map(circuit.filter(x=>x.type==="source_net").map(n=>[n.source_net_id,n.name]))
if(process.env.SAMPLE==="remaining"){
 const solved=new Set(JSON.parse(readFileSync("checkpoint/report.json","utf8")).filter(t=>t.solved).flatMap(t=>t.names))
 srj.connections=srj.connections.filter(c=>!solved.has(labels.get(c.name)??c.name))
 srj.traces=read("checkpoint/accepted.json.gz")
}
const stack=getCopperLayerNames(srj.layerCount)
const initial=(srj.traces??[]).map(t=>({...t,route:t.route.map(p=>p.route_type==="via"?{...p,layers:stack}:p)}))
const p=new Pipeline(srj)
while(!p.failed&&!p.solved&&!p.netToPointPairsSolver?.solved)p.step()
if(!p.netToPointPairsSolver?.solved)throw Error("Native pad pairs were not generated")
const pairs=p.netToPointPairsSolver.newConnections
const netNames=new Set(srj.connections.map(c=>c.name)),all=[...initial],errors=[],newTraces=[]
console.log("NATIVE_PAD_PAIRS",srj.connections.length,pairs.length,initial.length)
mkdirSync("calculated",{recursive:true})
for(const pair of pairs){
 const owner=netNames.has(pair.name)?pair.name:pair.__rootConnectionNames?.find(n=>netNames.has(n))
 if(!owner)throw Error("Missing electrical parent: "+pair.name)
 const layers=pair.pointsToConnect.map(p=>p.layer?[p.layer]:p.layers)
 const common=layers[0].find(z=>layers[1].includes(z))
 const [from,to]=pair.pointsToConnect.map((p,i)=>({...p,layer:common??layers[i][0]}))
 const connection={...pair,name:owner,pointsToConnect:[from,to]}
 const state={...srj,buses:[],connections:[connection],traces:all}
 const copper=new RoutedBusCopper(state,all)
 const width=signalWidth(state,connection)
 const span=Math.hypot(to.x-from.x,to.y-from.y)
 const wire=(p,layer)=>({route_type:"wire",x:p.x,y:p.y,width,layer})
 const route=[wire(from,from.layer),wire(to,from.layer)]
 if(from.layer!==to.layer)route.push({route_type:"via",x:to.x,y:to.y,from_layer:from.layer,to_layer:to.layer,layers:stack,via_diameter:srj.minViaPadDiameter,via_hole_diameter:srj.minViaHoleDiameter},wire(to,to.layer))
 const seed={type:"pcb_trace",pcb_trace_id:"ordinary-"+pair.name,connection_name:owner,route}
 const window={connection,trace:seed,from,to,initialMm:span,targetMm:span,minMm:0,maxMm:Infinity,allowedLayers:srj.allowedLayers??stack}
 let chosen
 const started=Date.now()
 for(const targetMm of [span,span+Math.max(2,span/4)]) {
   if(chosen)break
   for(const refine of [false,true]){
    chosen=copper.plan({...window,targetMm},{trace:seed,obstacles:all,refine})
    if(chosen)break
   }
 }
 if(!chosen)errors.push({owner,pair:pair.name,from,to})
 else{newTraces.push(chosen);all.push(chosen)}
 console.log("ROUTED_PAD_PAIR",JSON.stringify({name:labels.get(owner),pair:pair.name,solved:!!chosen,mm:Math.round(span*10)/10,ms:Date.now()-started}))
 writeFileSync("calculated/traces.json.gz",gzipSync(JSON.stringify(newTraces)))
 writeFileSync("calculated/errors.json",JSON.stringify(errors))
}
console.log("DIRECT_ORDINARY_RESULT",JSON.stringify({signals:srj.connections.length,pairs:pairs.length,routed:newTraces.length,open:errors.length,netsOpen:[...new Set(errors.map(e=>labels.get(e.owner)))]}))
