from pathlib import Path
from collections import Counter,defaultdict
import gzip,json,subprocess
import pcbnew as pcb
from shapely import STRtree,get_parts,union_all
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
  position=Point(coordinate(item.GetPosition()));rr=item.GetWidth()/2e6
  if item.GetNetname()=="GND":
   for z in item.GetLayerSet().CuStack():cu[z].append(position.buffer(rr,quad_segs=20))
   padsOnLayers.append((position,list(item.GetLayerSet().CuStack()),True))
  else:restricted.append(position.buffer(rr+radius+clear+.006,quad_segs=20))
  holes.append(position.buffer(item.GetDrillValue()/2e6+hole+rules["min_hole_to_hole"]+.006))
 else:
  geom=LineString([coordinate(item.GetStart()),coordinate(item.GetEnd())]).buffer(item.GetWidth()/2e6,quad_segs=16)
  if item.GetNetname()=="GND":cu[item.GetLayer()].append(geom)
  else:restricted.append(geom.buffer(radius+clear+.006,quad_segs=12))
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
print("PHYSICAL_GROUND_STITCHING",json.dumps({"candidates":candidates,"legalPairOptions":len(options),"selected":len(planned),"remainingComponents":len(required)}),flush=True)
origin=board.GetBoardEdgesBoundingBox().Centre()
export=[]
for i,pt in enumerate(planned):
 v=pcb.PCB_VIA(board);v.SetPosition(pcb.VECTOR2I(pcb.FromMM(pt.x),pcb.FromMM(pt.y)));v.SetWidth(pcb.FromMM(radius*2));v.SetDrill(pcb.FromMM(hole*2));v.SetLayerPair(pcb.F_Cu,pcb.B_Cu);v.SetNetCode(board.FindNet("GND").GetNetCode());board.Add(v)
 p={"x":pt.x-origin.x/1e6,"y":origin.y/1e6-pt.y}
 export.append({"type":"pcb_trace","pcb_trace_id":"connect-ground-islands-"+str(i),"connection_name":owner,"route":[{**p,"route_type":"wire","layer":"top","width":rules["min_track_width"]},{**p,"route_type":"via","from_layer":"top","to_layer":"bottom","layers":stack,"via_diameter":radius*2,"via_hole_diameter":hole*2},{**p,"route_type":"wire","layer":"bottom","width":rules["min_track_width"]}]})
Path("native/added-stitches.json.gz").write_bytes(gzip.compress(json.dumps(export).encode()))
pcb.ZONE_FILLER(board).Fill(board.Zones());board.BuildConnectivity()
pcb.SaveBoard(str(path),board)
subprocess.run(["kicad-cli","pcb","drc","--format","json","--severity-error","--output","native/drc.json",str(path)],check=True)
drc=json.loads(Path("native/drc.json").read_text())
g=[p for p in drc["unconnected_items"] if any("[GND]" in k["description"] for k in p["items"])]
print("PHYSICAL_GROUND_AFTER_REFILL",json.dumps({"added":len(planned),"groundOpen":len(g),"allOpen":len(drc["unconnected_items"]),"copperViolations":dict(Counter(v["type"] for v in drc["violations"]))}),flush=True)
