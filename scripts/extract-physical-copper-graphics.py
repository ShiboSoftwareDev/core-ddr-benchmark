import json, math
import pcbnew as pcb
board=pcb.LoadBoard("native/cm0.kicad_pcb")
center=board.GetBoardEdgesBoundingBox().Centre()
point=lambda p: {"x":(p.x-center.x)/1e6,"y":(center.y-p.y)/1e6}
layers={pcb.F_Cu:"top",pcb.In1_Cu:"inner1",pcb.In2_Cu:"inner2",pcb.B_Cu:"bottom"}
graphics=[]
refs=[("board",d) for d in board.GetDrawings()]+[(fp.GetReference(),d) for fp in board.GetFootprints() for d in fp.GraphicalItems()]
for ref,d in refs:
 if d.GetLayer() not in layers: continue
 layer=layers[d.GetLayer()]
 typename=d.GetClass()
 print("FABRICATED_GRAPHIC",ref,layer,typename,getattr(d,"GetShapeStr",lambda:"")(),getattr(d,"GetNetname",lambda:"")(),point(d.GetPosition()))
 if not isinstance(d,pcb.PCB_SHAPE):continue
 width=d.GetWidth()/1e6
 shape=d.GetShape()
 if shape==pcb.SHAPE_T_SEGMENT: vertices=[d.GetStart(),d.GetEnd()]
 elif shape in (pcb.SHAPE_T_ARC,pcb.SHAPE_T_CIRCLE):
  if shape==pcb.SHAPE_T_ARC:
   a=point(d.GetStart()); b=point(d.GetArcMid()); c=point(d.GetEnd())
   determinant=2*(a["x"]*(b["y"]-c["y"])+b["x"]*(c["y"]-a["y"])+c["x"]*(a["y"]-b["y"]))
   if abs(determinant)<1e-10:continue
   aa=a["x"]**2+a["y"]**2;bb=b["x"]**2+b["y"]**2;cc=c["x"]**2+c["y"]**2
   ox=(aa*(b["y"]-c["y"])+bb*(c["y"]-a["y"])+cc*(a["y"]-b["y"]))/determinant
   oy=(aa*(c["x"]-b["x"])+bb*(a["x"]-c["x"])+cc*(b["x"]-a["x"]))/determinant
   theta=lambda v:math.atan2(v["y"]-oy,v["x"]-ox)
   start=theta(a);angle=(theta(c)-start)%(2*math.pi)
   if (theta(b)-start)%(2*math.pi)>angle:angle-=2*math.pi
   radius=math.hypot(a["x"]-ox,a["y"]-oy)
  else:
   o=point(d.GetCenter());ox,oy=o["x"],o["y"];start=0;angle=2*math.pi;radius=d.GetRadius()/1e6
  error=.001
  steps=max(1,math.ceil(abs(angle)/(2*math.acos(max(-1,1-error/max(radius,error))))))
  path=[{"x":ox+radius*math.cos(start+angle*i/steps),"y":oy+radius*math.sin(start+angle*i/steps)} for i in range(steps+1)]
  graphics.append({"layer":layer,"width":width+2*error,"path":path});continue
 else:
  print("GRAPHIC_SHAPE",shape,d.GetBoundingBox());continue
 graphics.append({"layer":layer,"width":width,"path":[point(v) for v in vertices]})
print("PHYSICAL_ANTENNA_GRAPHICS",len(graphics))
open("fresh/physical-graphics.json","w").write(json.dumps(graphics))
