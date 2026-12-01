import gzip,json,math
from pathlib import Path
from collections import defaultdict
from shapely.geometry import Point,LineString,Polygon,box,mapping
from shapely import affinity,union_all,get_parts
from shapely.ops import nearest_points
def read(name):
 return json.loads(gzip.decompress(Path(name).read_bytes()))
srj=read("fresh/phase-3-input.json.gz")
circuit=read("fresh/circuit.json.gz")
layout=read("circuits/icepi-sbc.json.gz")
nets={e["source_net_id"]:e["name"] for e in circuit if e["type"]=="source_net"}
src={e["source_port_id"]:e for e in circuit if e["type"]=="source_port"}
parts={e["source_component_id"]:e["name"] for e in circuit if e["type"]=="source_component"}
ports={e["pcb_port_id"]:e for e in circuit if e["type"]=="pcb_port"}
target={p["name"]:p for p in layout["parts"] if p["name"] in ("U1","U2")}
pins={pin:(n["name"],n["selectorName"]) for n in layout["nets"] for pin in n["pins"]}
layers=["top","inner1","inner2","bottom"]
def xy(p):return (p["x"],p["y"])
def buffered(s,r):return s.buffer(r,quad_segs=32)
def shape(o):
 x,y=xy(o["center"]);w,h=o["width"],o["height"]
 if o.get("shape")=="circle":return buffered(Point(x,y),w/2)
 if o.get("shape")=="oval":
  if w>=h:g=buffered(LineString([(x-(w-h)/2,y),(x+(w-h)/2,y)]),h/2)
  else:g=buffered(LineString([(x,y-(h-w)/2),(x,y+(h-w)/2)]),w/2)
 else:g=box(x-w/2,y-h/2,x+w/2,y+h/2)
 return affinity.rotate(g,o.get("ccwRotationDegrees") or 0,origin=(x,y))
pads=[]; tests=[]
for o in srj["obstacles"]:
 if o.get("isCopperPour"):continue
 objnets=frozenset(n for n in o.get("connectedTo",[]) if n in nets)
 pads.append((shape(o),o["layers"],objnets))
 pp=ports.get(o.get("circuitJsonMetadata",{}).get("pcb_port_id"))
 if not pp:continue
 sp=src[pp["source_port_id"]];part=parts[sp["source_component_id"]];pin="pin"+str(sp.get("pin_number"))
 if part not in target:continue
 name,sel=pins.get("."+part+" > ."+pin,(None,None))
 if name not in ("+1V5","GND"):continue
 match=next((n for n in objnets if nets[n]==sel),next(iter(objnets),None))
 if not match:continue
 native=next(p for p in target[part]["pads"] if p.get("pin")==pin)
 tests.append((part,pin,native["number"],match,sel,Point(xy(o["center"]))))
pieces=[]
for tr in srj["traces"]:
 route=tr["route"];n=tr["connection_name"]
 for i,p in enumerate(route):
  if p["route_type"]=="via":
   dia=p.get("via_diameter") or p.get("diameter") or srj["minViaDiameter"]
   pieces.append((buffered(Point(xy(p)),dia/2),layers,n))
  elif i+1<len(route) and p["route_type"]=="wire":
   q=route[i+1]
   if q["route_type"]=="wire" and p["layer"]==q["layer"] and xy(p)!=xy(q):
    pieces.append((buffered(LineString([xy(p),xy(q)]),max(p["width"],q["width"])/2),[p["layer"]],n))
outline=Polygon([xy(p) for p in layout["outline"]])
vr=(srj.get("minViaPadDiameter") or srj["minViaDiameter"])/2
hr=(srj.get("minViaHoleDiameter") or .2)/2
clearance=srj["minTraceToPadEdgeClearance"];viaClear=srj["minViaEdgeToPadEdgeClearance"]
def union(items):
 return union_all(list(items))
rows=[]
print("INPUT_AREA",len(tests),len(pads),len(pieces),vr,hr,clearance,viaClear,[(p["name"],p["x"],p["y"]) for p in target.values()])
for net,sel in sorted({(t[3],t[4]) for t in tests}):
 known=union(Polygon([xy(p) for p in pour["outline"]]) for pour in layout["pours"] if pour["layer"].startswith("inner") and pour["selectorName"]==sel)
 foreignPads=union(g for g,ls,ns in pads if net not in ns)
 ownPads=union(g for g,ls,ns in pads if net in ns)
 foreignCopper=union(g for g,ls,n in pieces if n!=net)
 drill=buffered(outline,-vr-srj.get("minBoardEdgeClearance",0)).intersection(known).difference(union([buffered(foreignPads,vr+viaClear),buffered(ownPads,hr),buffered(foreignCopper,vr+clearance)]))
 topFixed=union([g for g,ls,ns in pads if "top" in ls and net not in ns]+[g for g,ls,n in pieces if "top" in ls and n!=net])
 for w in (0.1,0.25):
  free=buffered(outline,-w/2-srj.get("minBoardEdgeClearance",0)).difference(buffered(topFixed,w/2+clearance))
  regions=list(get_parts(free))
  for part,pin,ball,n,selector,pt in tests:
   if n!=net:continue
   region=next((geom for geom in regions if geom.covers(pt)),None)
   window=pt.buffer(4,quad_segs=32)
   available=region.intersection(window).intersection(drill) if region is not None else None
   area=available.area if available is not None else 0
   nearest=list(nearest_points(pt,available)[1].coords)[0] if area>1e-10 else None
   row={"part":part,"pin":pin,"ball":ball,"net":nets[net],"width":w,"area":area,"topArea":region.area if region is not None else 0,"nearest":nearest,"point":list(pt.coords)[0],"distance":pt.distance(Point(nearest)) if nearest else None}
   rows.append(row)
   if part=="U1" and ball in ["P15","R14","P16","P17","R16","T13","T14","T15"]:print("TRAPPED_PAD",json.dumps(row))
  print("COPPER_ACCESS",json.dumps({part:{"total":len([r for r in rows if r["part"]==part and r["net"]==nets[net] and r["width"]==w]),"noDrill":[r["ball"] for r in rows if r["part"]==part and r["net"]==nets[net] and r["width"]==w and r["area"]<1e-10]} for part in target}))
Path("area").mkdir(exist_ok=True);Path("area/pads.json").write_text(json.dumps(rows,indent=2))
