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
owner=next(n["source_net_id"] for n in circuit if n["type"]=="source_net" and n["name"]=="GND")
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
 if zone.GetNetname()!="GND" or zone.GetIsRuleArea():continue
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
   if pad.GetNetname()=="GND":cu[z].extend(ps)
   else:wireForbidden[z].extend(ps)
  if not shapes:continue
  geometry=union_all(shapes)
  if pad.GetNetname()=="GND":
   restricted.append(geometry.buffer(hole+.006))
   padsOnLayers.append((Point(coordinate(pad.GetPosition())),copperLayers,pad.GetAttribute()==pcb.PAD_ATTRIB_PTH))
  else:restricted.append(geometry.buffer(radius+clear+.006))
  drill=pad.GetDrillSize()
  if max(drill.x,drill.y)>0:
   holes.append(Point(coordinate(pad.GetPosition())).buffer(max(drill.x,drill.y)/2e6+hole+rules["min_hole_to_hole"]+.005))
for item in board.GetTracks():
 if isinstance(item,pcb.PCB_VIA):
  position=Point(coordinate(item.GetPosition()));rr=item.GetWidth(pcb.F_Cu)/2e6
  if item.GetNetname()=="GND":
   for z in item.GetLayerSet().CuStack():cu[z].append(position.buffer(rr,quad_segs=20))
   padsOnLayers.append((position,list(item.GetLayerSet().CuStack()),True))
  else:
   restricted.append(position.buffer(rr+radius+clear+.006,quad_segs=20))
   for z in layers:wireForbidden[z].append(position.buffer(rr,quad_segs=16))
  holes.append(position.buffer(item.GetDrillValue()/2e6+hole+rules["min_hole_to_hole"]+.006))
 else:
  geom=LineString([coordinate(item.GetStart()),coordinate(item.GetEnd())]).buffer(item.GetWidth()/2e6,quad_segs=16)
  if item.GetNetname()=="GND":cu[item.GetLayer()].append(geom)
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
def seekBridge(i,width,step,reach):
 z,shape=islands[i]
 if root(i) not in required or len(required)<2:return None
 x0,y0,x1,y1=shape.bounds
 if (x1-x0+2*reach)*(y1-y0+2*reach)>350:return None
 area=box(x0-reach,y0-reach,x1+reach,y1+reach)
 pointsX=np.arange(x0-reach,x1+reach+step,step)
 pointsY=np.arange(y0-reach,y1+reach+step,step)
 xx,yy=np.meshgrid(pointsX,pointsY)
 free=getWireSpace(z,width)
 seeds=np.flatnonzero((contains_xy(shape,xx,yy)&contains_xy(free,xx,yy)).ravel())
 if not seeds.size:return None
 def clearAt(px,py):return contains_xy(free,px,py)
 masks={}
 def allowedStep(dx,dy):
  k=(dx,dy)
  if k not in masks:
   masks[k]=(clearAt(xx+dx*step*.25,yy+dy*step*.25)&clearAt(xx+dx*step*.5,yy+dy*step*.5)&clearAt(xx+dx*step*.75,yy+dy*step*.75)&clearAt(xx+dx*step,yy+dy*step)).ravel()
  return masks[k]
 candidateVias=contains_xy(viaFree,xx,yy)
 gap=max(hole*2+rules["min_hole_to_hole"],radius*2+clear)+.006
 for p in planned:
  if p.distance(area)<=gap:candidateVias &= ((xx-p.x)**2+(yy-p.y)**2>gap*gap)
 end=np.full(xx.size,-1,dtype=np.int32);endVia=np.zeros(xx.size,dtype=np.bool_)
 for zz in layers:
  for k in trees[zz].query(area,predicate="intersects"):
   j=byLayer[zz][int(k)]
   if not useful(i,j):continue
   spots=contains_xy(islands[j][1],xx,yy)
   if zz!=z:spots &= candidateVias
   loc=spots.ravel() & ((end<0) if zz!=z else True)
   end[loc]=j;endVia[loc]=zz!=z
 if not np.any(end>=0):return None
 cols=len(pointsX);rows=len(pointsY)
 boundary=(contains_xy(free,xx,yy)&~contains_xy(shape,xx,yy))
 startCells=seeds
 if len(seeds)>400:
  nearer=binary_dilation(boundary,structure=np.ones((3,3))).ravel()
  startCells=[n for n in seeds if nearer[n] or end[n]>=0]
 if not len(startCells):return None
 costs=np.full(xx.size,np.inf);parents=np.full(xx.size,-2,dtype=np.int32);queue=[]
 for k in startCells:
  n=int(k);costs[n]=0;parents[n]=-1;queue.append((0.,n))
 heapq.heapify(queue)
 best=None;bestCost=float("inf");dirs=((1,0),(0,1),(-1,0),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1))
 while queue:
  d,n=heapq.heappop(queue)
  if d>costs[n]+1e-8:continue
  if d>=bestCost or d>reach*1.7:break
  if end[n]>=0:
   cost=d+(radius*2 if endVia[n] else 0)
   if cost<bestCost:best=(n,int(end[n]),bool(endVia[n]));bestCost=cost
  y,x=divmod(n,cols)
  for dx,dy in dirs:
   nx=x+dx;ny=y+dy
   if nx<0 or nx>=cols or ny<0 or ny>=rows:continue
   nn=ny*cols+nx;nd=d+step*(math.sqrt(2) if dx and dy else 1)
   if nd>=costs[nn]-1e-8 or not allowedStep(dx,dy)[n]:continue
   costs[nn]=nd;parents[nn]=n;heapq.heappush(queue,(nd,nn))
 if not best:return None
 n,j,via=best;route=[]
 while n>=0:
  y,x=divmod(n,cols);route.append((float(pointsX[x]),float(pointsY[y])));n=int(parents[n])
 route.reverse()
 if len(route)>2:route=list(LineString(route).simplify(step*0.001).coords)
 # Verify the final polyline, including narrow exits around nearby balls.
 if len(route)>1 and not free.covers(LineString(route)):return None
 return j,via,route
for width,step,reach in [(.2,.10,2.),(.2,.05,3.),(rules["min_track_width"],.05,3.5),(rules["min_track_width"],.035,5.)]:
 for i in sorted(range(len(islands)),key=lambda k:islands[k][1].area):
  if root(i)==biggestRoot():continue
  found=seekBridge(i,width,step,reach)
  if not found:continue
  j,via,route=found
  if not useful(i,j):continue
  z=islands[i][0]
  if via:planned.append(Point(route[-1]))
  if len(route)>1:surfaceWires.append((z,width,route))
  a,b=root(i),root(j);join(a,b);required.discard(b)
  print("ROUTED_GROUND_ISLAND",json.dumps(dict(roots=[a,b],via=via,layer=board.GetLayerName(z),width=width,remaining=len(required))),flush=True)
 print("GROUND_PASS",width,step,reach,"roots",len(required),flush=True)
 if len(required)<2:break

print("PHYSICAL_GROUND_STITCHING",json.dumps({"candidates":candidates,"legalPairOptions":len(options),"selected":len(planned),"remainingComponents":len(required)}),flush=True)
origin=board.GetBoardEdgesBoundingBox().Centre()
export=[]
for i,pt in enumerate(planned):
 v=pcb.PCB_VIA(board);v.SetPosition(pcb.VECTOR2I(pcb.FromMM(float(pt.x)),pcb.FromMM(float(pt.y))));v.SetWidth(pcb.FromMM(radius*2));v.SetDrill(pcb.FromMM(hole*2));v.SetLayerPair(pcb.F_Cu,pcb.B_Cu);v.SetNetCode(board.FindNet("GND").GetNetCode());board.Add(v)
 p={"x":pt.x-origin.x/1e6,"y":origin.y/1e6-pt.y}
 export.append({"type":"pcb_trace","pcb_trace_id":"connect-ground-islands-"+str(i),"connection_name":owner,"route":[{**p,"route_type":"wire","layer":"top","width":rules["min_track_width"]},{**p,"route_type":"via","from_layer":"top","to_layer":"bottom","layers":stack,"via_diameter":radius*2,"via_hole_diameter":hole*2},{**p,"route_type":"wire","layer":"bottom","width":rules["min_track_width"]}]})
for i,(z,width,route) in enumerate(surfaceWires):
 toTsx=lambda p:{"x":p[0]-origin.x/1e6,"y":origin.y/1e6-p[1],"route_type":"wire","layer":stack[layers.index(z)],"width":width}
 export.append({"type":"pcb_trace","pcb_trace_id":"ground-island-surface-"+str(i),"connection_name":owner,"route":list(map(toTsx,route))})
 for a,b in zip(route,route[1:]):
  tr=pcb.PCB_TRACK(board);tr.SetLayer(z);tr.SetWidth(pcb.FromMM(width));tr.SetStart(pcb.VECTOR2I(pcb.FromMM(a[0]),pcb.FromMM(a[1])));tr.SetEnd(pcb.VECTOR2I(pcb.FromMM(b[0]),pcb.FromMM(b[1])));tr.SetNetCode(board.FindNet("GND").GetNetCode());board.Add(tr)
Path("native/added-stitches.json.gz").write_bytes(gzip.compress(json.dumps(export).encode()))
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
