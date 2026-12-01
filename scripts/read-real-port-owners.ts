import {readFileSync,readdirSync,mkdirSync,writeFileSync} from "node:fs"
import {gunzipSync} from "node:zlib"
import {BgaRoutingGrid} from "../node_modules/@tscircuit/bga-escape-routing-solver/lib/bga-escape-routing/BgaRoutingGrid"
import {BgaRoutingCopper} from "../node_modules/@tscircuit/bga-escape-routing-solver/lib/bga-escape-routing/BgaRoutingCopper"
import {findTerminalEscape} from "../node_modules/@tscircuit/bga-escape-routing-solver/lib/bga-escape-routing/findTerminalEscape"
import {BgaGrid} from "../lib/solvers/BgaTopologyGeneratorSolver/bga-grid"
import {getBgaLikeObstacleSubset} from "../lib/solvers/ComponentDetectionSolver/detectors/bga/BgaComponentDetector"
const read=p=>JSON.parse(gunzipSync(readFileSync("../"+p)).toString())
const fs=readdirSync("../fresh").filter(n=>/^phase-\d+-input/.test(n)).toSorted((a,b)=>+a.split("-")[1]-+b.split("-")[1])
const phases=fs.map(n=>read("fresh/"+n))
const input=phases.at(-1),circuit=read("fresh/circuit.json.gz"),rows=read("prepared/remaining.json.gz")
const names=new Map(circuit.filter(e=>e.type==="source_net").map(n=>[n.name,n.source_net_id]))
const parts=new Map(circuit.filter(e=>e.type==="source_component").map(e=>[e.source_component_id,e.name]))
const components=new Map(circuit.filter(e=>e.type==="pcb_component").map(e=>[e.pcb_component_id,parts.get(e.source_component_id)]))
const available=rows.map(r=>({...r,conn:{...r.conn,name:names.get(r.name)}})).filter(r=>r.conn.name)
const padsByPart=Map.groupBy(input.obstacles.filter(o=>o.componentId&&o.shape==="circle"),o=>o.componentId)
const all=[]
for(const [id,pads] of padsByPart){
 if(pads.length<15)continue
 const balls=getBgaLikeObstacleSubset(pads);if(!balls)continue
 const lattice=BgaGrid.fromObstacles(balls);if(!lattice)continue
 const bga={center:balls[0].center,pitch:Math.min(lattice.pitchX,lattice.pitchY)}
 const xy=p=>p.x.toFixed(5)+"/"+p.y.toFixed(5)
 const padIds=new Set(input.obstacles.filter(o=>o.componentId===id).map(o=>xy(o.center)))
 const chosen=available.map(r=>({...r,points:r.conn.pointsToConnect.filter(p=>p.layer&&padIds.has(xy(p)))})).filter(r=>r.points.length)
 const connections=chosen.map(r=>({...r.conn,pointsToConnect:r.points}))
 if(!connections.length)continue
 const board={...input,connections,traceClearance:input.minTraceToPadEdgeClearance,viaToPadClearance:input.minViaEdgeToPadEdgeClearance,via:{padDiameter:input.minViaPadDiameter,holeDiameter:input.minViaHoleDiameter},fixedTraces:[]}
 const before=new Map()
 for(const index of [...new Set([0,2,3,4,5,phases.length-1])].filter(i=>i<phases.length)){
  const copper=phases[index].traces??[]
  // Keep every trace geometrically present while allowing a pad to reuse its own net.
  const req={board,bga,signalLayers:[0,1,2,3]}
  const grid=new BgaRoutingGrid(req)
  if(!grid.fitsMemoryBudget()){console.log("LOCAL_GRID_BUDGET",id,bga.pitch,grid.columns,grid.rows,connections.length);continue}
  const scene=new BgaRoutingCopper(grid,board),owner=new Map(connections.map((c,i)=>[c.name,i+1]))
  for(const t of copper)scene.markRoute(t.route,owner.get(t.connection_name)??-1)
  const hits=[],counts={}
  for(const [i,r] of chosen.entries())for(const p of r.points){
   const z=p.layer==="top"?0:3,cell=grid.getCell(p,z)
   if(cell===undefined)continue
   const q=findTerminalEscape({terminal:{point:p,owner:i+1,width:grid.widthByConnectionName.get(r.conn.name),cell,terminalId:p.pcb_port_id},countSites:false},scene)
   const h={pad:p.pcb_port_id,net:r.name,group:r.group,x:p.x,y:p.y,sites:q.count,origin:scene.wires.get(grid.widthByConnectionName.get(r.conn.name))[cell]}
   if(index===0)before.set(p.pcb_port_id,q.count)
   if(!q.count)hits.push(h)
   const a=counts[r.group]??=[0,0,0];a[0]++;a[1]+=Number(q.count===0);a[2]+=Number(!q.count&&before.get(p.pcb_port_id)>0)
  }
  const summary={part:components.get(id)??id,pitch:bga.pitch,phase:index+1,traces:copper.length,counts,blocked:hits}
  all.push(summary);console.log("BGA_PAD_EXITS",JSON.stringify({...summary,blocked:hits.filter(h=>h.group!=="Supply").slice(0,6)}).slice(0,2600))
 }
}
mkdirSync("../calculated",{recursive:true});writeFileSync("../calculated/physical-bga-access.json",JSON.stringify(all))
