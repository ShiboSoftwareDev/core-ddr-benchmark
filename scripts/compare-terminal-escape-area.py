import json,gzip,math,os
from pathlib import Path
from shapely.geometry import Point, LineString, Polygon, box
from shapely import affinity,union_all,get_parts
from shapely.ops import nearest_points
import pcbnew as pcb
def read(p): return json.loads(gzip.decompress(Path(p).read_bytes()))
def xy(p): return (p["x"],p["y"])
def buffered(geom,r): return geom.buffer(r,quad_segs=24)
def obstacle_shape(o):
    x,y=xy(o["center"]);w,h=o["width"],o["height"]
    if o.get("shape")=="circle": return buffered(Point(x,y),w/2)
    g=box(x-w/2,y-h/2,x+w/2,y+h/2)
    return affinity.rotate(g,o.get("ccwRotationDegrees",0) or 0,origin=(x,y))
sample=os.environ["SAMPLE"]
last=max(Path("fresh").glob("phase-*-input.json.gz"),key=lambda p:int(p.name.split("-")[1]))
s=read(last)
layout=read("circuits/icepi-sbc.json.gz")
board=pcb.LoadBoard("native.kicad_pcb")
center=board.GetBoardEdgesBoundingBox().Centre()
pads={ (round((p.GetPosition().x-center.x)/1e6,5),round((center.y-p.GetPosition().y)/1e6,5)):(fp.GetReference(),p) for fp in board.GetFootprints() for p in fp.Pads() }
open_pairs=json.loads(Path("search/errors.json").read_text())
base=s.get("traces",[])
print("FAB_RULES",json.dumps({k:s.get(k) for k in ["minTraceWidth","minTraceToPadEdgeClearance","minViaEdgeToPadEdgeClearance","minViaPadDiameter","minViaHoleDiameter","allowViaInPad","defaultObstacleMargin"]}))
land=[(o,obstacle_shape(o),set(o.get("connectedTo",[]))) for o in s["obstacles"]]
traces=[]
for t in base:
    owner=t["connection_name"]
    for a,b in zip(t["route"],t["route"][1:]+[None]):
        if a["route_type"]=="via": traces.append((t,buffered(Point(xy(a)),(a.get("via_diameter") or s["minViaPadDiameter"])/2),["top","inner1","inner2","bottom"]))
        if b and xy(a)!=xy(b):
            layer=a.get("layer",a.get("to_layer"))
            traces.append((t,buffered(LineString([xy(a),xy(b)]),(a.get("width") or b.get("width") or s["minTraceWidth"])/2),[layer]))
seen=set()
for failure in open_pairs:
 netId=failure["owner"]
 source=next(c for c in s["connections"] if c["name"]==netId)
 for end in [failure["from"],failure["to"]]:
    pos=tuple(round(v,5) for v in xy(end));identity=pads.get(pos)
    if not identity or identity[0] not in ["U1","U2","U22","U3","U20"] or pos in seen:continue
    seen.add(pos);fp,pad=identity;point=Point(xy(end));layer=end.get("layer") or end["layers"][0]
    n=pad.GetNetname()
    nearbyShapes=[(o,g,k) for o,g,k in land if point.distance(g)<4.5]
    nearbyTracks=[(t,g,ls) for t,g,ls in traces if point.distance(g)<4.5]
    aliases={netId,end.get("pointId"),end.get("pcb_port_id")}
    window=box(point.x-4,point.y-4,point.x+4,point.y+4)
    own=[g for o,g,ids in nearbyShapes if ids&aliases]
    foreign=[(o,g) for o,g,ids in nearbyShapes if not ids&aliases]
    actual=[tr for tr in board.GetTracks() if tr.GetNetCode()==pad.GetNetCode()]
    native=[tr for tr in actual if tr.Type()==pcb.PCB_TRACE_T and min(math.hypot(v.x-pad.GetPosition().x,v.y-pad.GetPosition().y) for v in [tr.GetStart(),tr.GetEnd()]) < 10]
    nativeWidth=sorted({round(tr.GetWidth()/1e6,5) for tr in native})
    same=next((o for o,g,ids in nearbyShapes if point.distance(g)<1e-6 and layer in o["layers"] and ids&aliases),{})
    traceWidth=source.get("nominalTraceWidth") or s["minTraceWidth"]
    info={"name":n,"part":fp,"pad":pad.GetNumber(),"padShape":same.get("shape"),"size":same.get("width"),"nominal":traceWidth,"nativeEscapeWidths":nativeWidth,"xy":pos,"cases":[]}
    cl=s["minTraceToPadEdgeClearance"]
    vr=s["minViaPadDiameter"]/2;hr=s["minViaHoleDiameter"]/2
    for mode in ["lands","ddr","all"]:
        pieces=[(t,g,ls) for t,g,ls in nearbyTracks if t["connection_name"]!=netId and (mode=="all" or mode=="ddr" and not t["pcb_trace_id"].startswith("fanout:"))]
        for w in sorted({traceWidth,s["minTraceWidth"]}):
            copper=union_all([g for o,g in foreign if layer in o["layers"]]+[g for t,g,ls in pieces if layer in ls])
            region=next((poly for poly in get_parts(window.difference(buffered(copper,w/2+cl-1e-7))) if poly.covers(point)),None)
            drill=window.difference(union_all([buffered(union_all([g for o,g in foreign]),vr+s["minViaEdgeToPadEdgeClearance"]-1e-7),buffered(union_all(own),hr),buffered(union_all([g for t,g,ls in pieces]),vr+cl-1e-7)]))
            allowed=region.intersection(drill) if region is not None else None
            info["cases"].append([mode,w,round(region.area,6) if region is not None else 0,round(allowed.area,7) if allowed is not None else 0,bool(region is not None and region.intersects(window.boundary))])
    print("PHYSICAL_PAD_ESCAPE",json.dumps(info),flush=True)
