from pathlib import Path
from collections import Counter,defaultdict
import gzip,json,subprocess
import pcbnew as pcb
from shapely import STRtree,get_parts,union_all,contains_xy,prepare
from scipy.ndimage import binary_dilation
import numpy as np,heapq,math
from shapely.geometry import box
from shapely.geometry import Point,Polygon,LineString
from shapely.ops import polylabel
path=Path("native/cm0.kicad_pcb")
board=pcb.LoadBoard(str(path))
rules=json.loads(gzip.decompress(Path("circuits/icepi-sbc.json.gz").read_bytes()))["rules"]
read=lambda p:json.loads(gzip.decompress(Path(p).read_bytes()))
circuit=read("fresh/circuit.json.gz")
import os
netName=os.environ.get("ROUTE_NET","GND")
layout=read("circuits/icepi-sbc.json.gz")
net=next(n for n in layout["nets"] if n["name"]==netName)
owner=next(n["source_net_id"] for n in circuit if n["type"]=="source_net" and n["name"]==net["selectorName"])
print("ROUTE_NET",netName,"nominal width",net["width"],flush=True)
layers=[pcb.F_Cu,pcb.In1_Cu,pcb.In2_Cu,pcb.B_Cu]
stack=["top","inner1","inner2","bottom"]
radius=rules["min_via_diameter"]/2;hole=rules["min_through_hole_diameter"]/2
clear=rules["min_clearance"]
coordinate=lambda p:(p.x/1e6,p.y/1e6)
def polys(shape):
 for i in range(shape.OutlineCount()):
  outer=[coordinate(p) for p in shape.COutline(i).CPoints()]
  holes=[[coordinate(p) for p in shape.CHole(i,j).CPoints()] for j in range(shape.HoleCount(i))]
  if len(outer)>=3:
   geom=Polygon(outer,[h for h in holes if len(h)>=3])
   if not geom.is_valid:geom=geom.buffer(0)
   yield from (v for v in get_parts(geom) if v.geom_type=="Polygon" and not v.is_empty)
plane={z:[] for z in layers}
for zone in board.Zones():
 if zone.GetNetname()!=netName or zone.GetIsRuleArea():continue
 for z in zone.GetLayerSet().CuStack():
  plane[z].extend(polys(zone.GetFilledPolysList(z)))
print("REAL_GROUND_ZONE_ISLANDS",[(board.GetLayerName(z),len(v)) for z,v in plane.items()],flush=True)
cu={z:list(v) for z,v in plane.items()}
restricted=[];holes=[];padsOnLayers=[]
wireForbidden={z:[] for z in layers}
for fp in board.GetFootprints():
 for pad in fp.Pads():
  copperLayers=[z for z in layers if pad.IsOnLayer(z)]
  if not copperLayers:continue
  shapes=[]
  for z in copperLayers:
   shape=pcb.SHAPE_POLY_SET()
   pad.TransformShapeToPolygon(shape,z,0,pcb.FromMM(.003),pcb.ERROR_OUTSIDE)
   ps=list(polys(shape));shapes.extend(ps)
   if pad.GetNetname()==netName:cu[z].extend(ps)
   else:wireForbidden[z].extend(ps)
  if not shapes:continue
  geometry=union_all(shapes)
  if pad.GetNetname()==netName:
   restricted.append(geometry.buffer(hole+.006))
   padsOnLayers.append((Point(coordinate(pad.GetPosition())),copperLayers,pad.GetAttribute()==pcb.PAD_ATTRIB_PTH))
  else:restricted.append(geometry.buffer(radius+clear+.006))
  drill=pad.GetDrillSize()
  if max(drill.x,drill.y)>0:
   holes.append(Point(coordinate(pad.GetPosition())).buffer(max(drill.x,drill.y)/2e6+hole+rules["min_hole_to_hole"]+.005))
for item in board.GetTracks():
 if isinstance(item,pcb.PCB_VIA):
  position=Point(coordinate(item.GetPosition()));rr=item.GetWidth(pcb.F_Cu)/2e6
  if item.GetNetname()==netName:
   for z in item.GetLayerSet().CuStack():cu[z].append(position.buffer(rr,quad_segs=20))
   padsOnLayers.append((position,list(item.GetLayerSet().CuStack()),True))
  else:
   restricted.append(position.buffer(rr+radius+clear+.006,quad_segs=20))
   for z in layers:wireForbidden[z].append(position.buffer(rr,quad_segs=16))
  holes.append(position.buffer(item.GetDrillValue()/2e6+hole+rules["min_hole_to_hole"]+.006))
 else:
  geom=LineString([coordinate(item.GetStart()),coordinate(item.GetEnd())]).buffer(item.GetWidth()/2e6,quad_segs=16)
  if item.GetNetname()==netName:cu[item.GetLayer()].append(geom)
  else:
   restricted.append(geom.buffer(radius+clear+.006,quad_segs=12));wireForbidden[item.GetLayer()].append(geom)
islands=[];byLayer={}
for z in layers:
 items=list(p for p in get_parts(union_all(cu[z])) if p.geom_type=="Polygon")
 byLayer[z]=list(range(len(islands),len(islands)+len(items)))
 islands.extend((z,v) for v in items)
parent=list(range(len(islands)))
def root(i):
 while parent[i]!=i:
  parent[i]=parent[parent[i]];i=parent[i]
 return i
def join(a,b):
 a,b=root(a),root(b)
 if a!=b:parent[b]=a
trees={z:STRtree([islands[i][1] for i in ids]) for z,ids in byLayer.items()}
terminations=set()
for pos,ls,conducts in padsOnLayers:
 ids=[byLayer[z][int(j)] for z in ls for j in trees[z].query(pos,predicate="intersects")]
 if ids:
  terminations.update(ids)
  if conducts:
   for i in ids[1:]:join(ids[0],i)
required={root(i) for i in terminations}
print("GROUND_PHYSICAL_COMPONENTS",len(required),"all polygons",len(islands),"all components",len(set(map(root,range(len(islands))))),flush=True)
blocked=restricted+holes;index=STRtree(blocked)
boundary=pcb.SHAPE_POLY_SET()
assert board.GetBoardPolygonOutlines(boundary)
availableBoard=union_all(list(polys(boundary))).buffer(-radius-rules["min_copper_edge_clearance"]-.005)
planned=[];candidates=0
def useful(i,j):
 a,b=root(i),root(j)
 return a!=b and a in required and b in required
def make_candidate(i,j):
 global candidates
 a,b=islands[i][1],islands[j][1]
 overlap=a.intersection(b).intersection(availableBoard)
 if overlap.is_empty or overlap.area<.0001:return None
 candidates+=1
 relevant=[blocked[int(k)] for k in index.query(overlap,predicate="intersects")]
 if relevant:overlap=overlap.difference(union_all(relevant))
 if planned:overlap=overlap.difference(union_all([p.buffer(max(hole*2+rules["min_hole_to_hole"],radius*2+clear)+.006) for p in planned]))
 pieces=[v for v in get_parts(overlap) if v.geom_type=="Polygon" and v.area>=.0001]
 if not pieces:return None
 region=max(pieces,key=lambda p:p.area)
 point=polylabel(region,tolerance=.025)
 return (point,region.area)
options=[]
for z,ids in byLayer.items():
 for i in ids:
  if root(i) not in required:continue
  shape=islands[i][1]
  for zz in layers[layers.index(z)+1:]:
   for indexInLayer in trees[zz].query(shape,predicate="intersects"):
    j=byLayer[zz][int(indexInLayer)]
    if useful(i,j):
     result=make_candidate(i,j)
     if result:options.append((result[1],i,j))
for _,i,j in sorted(options,reverse=True):
 if not useful(i,j):continue
 candidate=make_candidate(i,j)
 if not candidate:continue
 point,_=candidate
 coupled=set(root(byLayer[z][int(j)]) for z in layers for j in trees[z].query(point,predicate="intersects"))
 coupled.intersection_update(required)
 if len(coupled)<2:continue
 planned.append(point)
 lead=min(coupled)
 for n in coupled:
  join(lead,n)
  if n!=lead:required.discard(n)
surfaceWires=[]
for _,region in islands:prepare(region)
prepare(availableBoard)
viaFree=availableBoard.difference(union_all(blocked))
prepare(viaFree)
wireSpace={}
def getWireSpace(z,width):
 key=(z,width)
 if key not in wireSpace:
  forbidden=union_all(wireForbidden[z]).buffer(width/2+clear+.0025)
  free=availableBoard.difference(forbidden)
  prepare(free)
  wireSpace[key]=free
 return wireSpace[key]
def biggestRoot():
 sizes=Counter()
 for i,(_,region) in enumerate(islands):sizes[root(i)]+=region.area
 return sizes.most_common(1)[0][0]
print("VIA_CLEARANCE_INDEX_READY",len(blocked),flush=True)
wireIndex={z:STRtree(v) for z,v in wireForbidden.items()}
def localUnion(items,idx,area):
 return union_all([items[int(k)] for k in idx.query(area,predicate="intersects")])
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.ndimage import binary_erosion

def getBridge(i,width,pitch,padding):
 z,shape=islands[i]
 x0,y0,x1,y1=shape.bounds
 nx=math.ceil((x1-x0+padding*2)/pitch)+1
 ny=math.ceil((y1-y0+padding*2)/pitch)+1
 if nx*ny>230000:return None
 xs=x0-padding+np.arange(nx)*pitch
 ys=y0-padding+np.arange(ny)*pitch
 xx,yy=np.meshgrid(xs,ys)
 ar=box(xs[0],ys[0],xs[-1],ys[-1])
 nl=len(layers);size=xx.size
 startMask=contains_xy(shape,xx,yy)
 if not np.any(startMask):return None
 free=[getWireSpace(layer,width) for layer in layers]
 walk=[contains_xy(region,xx,yy) for region in free]
 startMask &= walk[layers.index(z)]
 # Every new edge leaves or enters a legal region. Intersections with
 # narrow copper after rasterization are tested on the final line as well.
 startMask &= ~binary_erosion(startMask,structure=np.ones((3,3)))
 seeds=np.flatnonzero(startMask).astype(np.int32)+layers.index(z)*size
 if not seeds.size:return None
 target=np.full((nl,ny,nx),-1,dtype=np.int32)
 for iz,layer in enumerate(layers):
  for k in trees[layer].query(ar,predicate="intersects"):
   j=byLayer[layer][int(k)]
   if useful(i,j):
    matched=contains_xy(islands[j][1],xx,yy)&walk[iz]
    target[iz][matched]=j
 targets=np.flatnonzero(target.ravel()>=0)
 if not targets.size:return None
 drill=contains_xy(viaFree,xx,yy)
 for pt in planned:
  if pt.distance(ar)<1:
   gap=max(hole*2+rules["min_hole_to_hole"],radius*2+clear)+.006
   drill &= (xx-pt.x)**2+(yy-pt.y)**2>gap*gap
 ids=np.arange(size,dtype=np.int32).reshape(ny,nx)
 starts=[];ends=[];weights=[]
 def add(a,b,cost):
  if a.size:
   starts.append(a);ends.append(b);weights.append(np.full(a.size,cost,dtype=np.float64))
 for iz,layer in enumerate(layers):
  for dx,dy in [(1,0),(0,1),(1,1),(-1,1)]:
   ys0=slice(0,ny-dy);ys1=slice(dy,ny)
   xs0=slice(max(0,-dx),min(nx,nx-dx));xs1=slice(max(0,dx),min(nx,nx+dx))
   left=(ys0,xs0);right=(ys1,xs1)
   m=walk[iz][left]&walk[iz][right]
   m &= contains_xy(free[iz],xx[left]+dx*pitch/2,yy[left]+dy*pitch/2)
   a=ids[left][m]+iz*size;b=ids[right][m]+iz*size
   add(a,b,pitch*(math.sqrt(2) if dx and dy else 1))
 for u in range(nl):
  for v in range(u):
   m=ids[drill&walk[u]&walk[v]]
   add(m+u*size,m+v*size,.8)
 if not starts:return None
 graph=coo_matrix((np.concatenate(weights),(np.concatenate(starts),np.concatenate(ends))),shape=(nl*size,nl*size)).tocsr()
 distance,previous,source=dijkstra(graph,directed=False,indices=seeds,min_only=True,return_predecessors=True,limit=2.6*padding+max(x1-x0,y1-y0))
 possible=targets[np.isfinite(distance[targets])]
 if not possible.size:return None
 end=int(possible[np.argmin(distance[possible])]);dest=int(target.ravel()[end])
 points=[];node=end
 while node>=0:
  iz,c=divmod(node,size);y,x=divmod(c,nx)
  points.append((layers[iz],float(xs[x]),float(ys[y])))
  node=int(previous[node])
 points.reverse()
 vias=[];wires=[]
 current=points[0][0];line=[points[0][1:]]
 def flush():
  if len(line)<2:return True
  wire=LineString(line).simplify(pitch*.001)
  if not free[layers.index(current)].covers(wire):return False
  wires.append((current,width,list(wire.coords)))
  return True
 for layer,x,y in points[1:]:
  if layer!=current:
   if not flush():return None
   vias.append(Point(x,y));current=layer;line=[(x,y)]
  else:line.append((x,y))
 if not flush():return None
 if any(a.distance(b)<2*hole+rules["min_hole_to_hole"]+.005 for k,a in enumerate(vias) for b in vias[:k]):return None
 return dest,vias,wires,round(float(distance[end]),3)
def describe():
 for r in sorted(required):
  if r==biggestRoot():continue
  pieces=[(board.GetLayerName(layer),round(region.area,3),[round(t,2) for t in region.bounds]) for k,(layer,region) in enumerate(islands) if root(k)==r]
  print("REMAINING_COPPER_COMPONENT",netName,r,json.dumps(pieces[:8]),flush=True)
width=net["width"]
for width,pitch,padding in [(width,.12,2.5),(width,.08,3.5),(max(rules["min_track_width"],min(width,.15)),.065,4.5),(rules["min_track_width"],.045,5.)]:
 if len(required)<2:break
 for i in sorted(range(len(islands)),key=lambda k:islands[k][1].area):
  if root(i) not in required or root(i)==biggestRoot():continue
  plan=getBridge(i,width,pitch,padding)
  if not plan:continue
  j,vias,wires,total=plan
  if not useful(i,j):continue
  a,b=root(i),root(j);join(a,b);required.discard(b)
  planned.extend(vias);surfaceWires.extend(wires)
  print("BRIDGE_BETWEEN_CONDUCTORS",netName,round(width,4),total,len(vias),"groups left",len(required),flush=True)
 print("MULTILAYER_COMPONENTS",netName,width,pitch,padding,len(required),flush=True)
describe()
origin=board.GetBoardEdgesBoundingBox().Centre()
export=[]
for i,pt in enumerate(planned):
 v=pcb.PCB_VIA(board);v.SetPosition(pcb.VECTOR2I(pcb.FromMM(float(pt.x)),pcb.FromMM(float(pt.y))));v.SetWidth(pcb.FromMM(radius*2));v.SetDrill(pcb.FromMM(hole*2));v.SetLayerPair(pcb.F_Cu,pcb.B_Cu);v.SetNetCode(board.FindNet(netName).GetNetCode());board.Add(v)
 p={"x":pt.x-origin.x/1e6,"y":origin.y/1e6-pt.y}
 export.append({"type":"pcb_trace","pcb_trace_id":"pour-bridge-via-"+owner+"-"+str(i),"connection_name":owner,"route":[{**p,"route_type":"wire","layer":"top","width":rules["min_track_width"]},{**p,"route_type":"via","from_layer":"top","to_layer":"bottom","layers":stack,"via_diameter":radius*2,"via_hole_diameter":hole*2},{**p,"route_type":"wire","layer":"bottom","width":rules["min_track_width"]}]})
for i,(z,width,route) in enumerate(surfaceWires):
 toTsx=lambda p:{"x":p[0]-origin.x/1e6,"y":origin.y/1e6-p[1],"route_type":"wire","layer":stack[layers.index(z)],"width":width}
 export.append({"type":"pcb_trace","pcb_trace_id":"pour-bridge-wire-"+owner+"-"+str(i),"connection_name":owner,"route":list(map(toTsx,route))})
 for a,b in zip(route,route[1:]):
  tr=pcb.PCB_TRACK(board);tr.SetLayer(z);tr.SetWidth(pcb.FromMM(width));tr.SetStart(pcb.VECTOR2I(pcb.FromMM(a[0]),pcb.FromMM(a[1])));tr.SetEnd(pcb.VECTOR2I(pcb.FromMM(b[0]),pcb.FromMM(b[1])));tr.SetNetCode(board.FindNet(netName).GetNetCode());board.Add(tr)
from hashlib import sha256
key=sha256(netName.encode()).hexdigest()[:10]
Path("native/extra-routes-"+key+".json.gz").write_bytes(gzip.compress(json.dumps(export).encode()))
pcb.ZONE_FILLER(board).Fill(board.Zones());board.BuildConnectivity()
pcb.SaveBoard(str(path),board)
subprocess.run(["kicad-cli","pcb","drc","--format","json","--severity-error","--output","native/drc.json",str(path)],check=True)
drc=json.loads(Path("native/drc.json").read_text())
g=[p for p in drc["unconnected_items"] if any("[GND]" in k["description"] for k in p["items"])]
names={p.GetNetname() for fp in board.GetFootprints() for p in fp.Pads()}
itemName=lambda i: i.get("description","")
openNets=Counter()
for p in drc["unconnected_items"]:
 for item in p["items"]:
  matches=[n for n in names if n and "["+str(n)+"]" in itemName(item)]
  if matches:openNets[str(matches[0])]+=1;break
print("OPEN_NETS_AFTER_GROUND",json.dumps(openNets),flush=True)
print("PHYSICAL_GROUND_AFTER_REFILL",json.dumps({"added":len(planned),"addedSurfaceRoutes":len(surfaceWires),"groundOpen":len(g),"allOpen":len(drc["unconnected_items"]),"copperViolations":dict(Counter(v["type"] for v in drc["violations"]))}),flush=True)
