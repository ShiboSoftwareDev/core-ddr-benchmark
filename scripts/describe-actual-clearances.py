import json,gzip
from pathlib import Path
import pcbnew as pcb
b=pcb.LoadBoard("native/cm0.kicad_pcb")
center=b.GetBoardEdgesBoundingBox().Centre()
items={obj.m_Uuid.AsString():obj for obj in [*b.GetTracks(),*(p for fp in b.GetFootprints() for p in fp.Pads())]}
def xy(v):
 return (round(pcb.ToMM(v.x-center.x),6),round(pcb.ToMM(center.y-v.y),6))
traces=json.loads(gzip.decompress(Path("fresh/phase-1-output.json.gz").read_bytes()))["traces"]
padRef={pad.m_Uuid.AsString():fp.GetReference() for fp in b.GetFootprints() for pad in fp.Pads()}
for err in json.loads(Path("native/drc.json").read_text())["violations"][:12]:
    record=[]
    for item in err["items"]:
        obj=items.get(item["uuid"])
        if not obj:continue
        pos=xy(obj.GetPosition())
        desc={"t":obj.GetClass(),"net":obj.GetNetname(),"p":pos}
        if obj.GetClass()=="PCB_TRACK":desc.update(a=xy(obj.GetStart()),b=xy(obj.GetEnd()),w=pcb.ToMM(obj.GetWidth()))
        if obj.GetClass()=="PCB_VIA":desc.update(d=pcb.ToMM(obj.GetWidth()))
        if obj.GetClass()=="PAD":desc.update(ref=padRef[item['uuid']],pin=obj.GetNumber(),w=pcb.ToMM(obj.GetSize().x),h=pcb.ToMM(obj.GetSize().y))
        desc["r"]=[]
        for t in traces:
            for i,p in enumerate(t["route"]):
                if abs(p["x"]-pos[0])>0.000002 or abs(p["y"]-pos[1])>0.000002:continue
                desc["r"].append([t["pcb_trace_id"],i,t["route"][max(0,i-1):i+2]])
                if len(desc["r"])==3:break
            if len(desc["r"])==3:break
        record.append(desc)
    print("REAL_COPPER_RULE",err["description"],json.dumps(record)[:4200])
