from pathlib import Path
import collections,gzip,json,re
import pcbnew as pcb

work=Path("control")
board=pcb.LoadBoard(str(work/"cm0.kicad_pcb"))
layout=json.loads(gzip.decompress(Path("circuits/icepi-sbc.json.gz").read_bytes()))
traces=list(board.GetTracks())
assert len(list(board.GetFootprints()))==280 and traces
timed=json.loads(gzip.decompress(Path("circuits/icepi.json.gz").read_bytes()))["traces"]
protected={t["nativeNet"] for t in timed}
assert len(protected)==50
for t in traces:t.SetLocked(t.GetNetname() in protected)
pcb.SaveBoard(str(work/"cm0.kicad_pcb"),board)
assert pcb.ExportSpecctraDSN(board,str(work/"cm0.dsn"))
dsn=(work/"cm0.dsn").read_text()
assert "(type fix)" in dsn and "(unit um)" in dsn
def expr_at(text,start):
    depth=0
    for m in re.finditer(r'"(?:[^"\\]|\\.)*"|[()]',text[start:]):
        if m[0]=="(":depth+=1
        elif m[0]==")":
            depth-=1
            if depth==0:return text[start:start+m.end()]
    raise ValueError("Incomplete DSN expression")
offset=dsn.index("(network")
network=expr_at(dsn,offset)
classes=[expr_at(network,m.start()) for m in re.finditer(r'\(class\s',network)]
assert classes
for block in classes:network=network.replace(block,"",1)
via=f'Via[0-3]_{layout["rules"]["min_via_diameter"]*1000:g}:{layout["rules"]["min_through_hole_diameter"]*1000:g}_um'
assert via in dsn,via
widths=collections.defaultdict(list)
for n in layout["nets"]:
    if len(n["pins"])>1:widths[n["width"]].append(n["name"])
assert sum(map(len,widths.values()))==230
quote=lambda s:'"'+s.replace("\\","\\\\").replace('"','\\"')+'"'
netclasses=[]
for width,names in sorted(widths.items()):
    netclasses.append("(class "+quote("TSX "+str(width))+" "+" ".join(map(quote,names))+
       " (circuit (use_via "+quote(via)+")) (rule (width "+str(width*1000)+") (clearance "+str(layout["rules"]["min_clearance"]*1000)+")))")
network=network[:-1]+"\n"+"\n".join(netclasses)+"\n)"
dsn=dsn[:offset]+network+dsn[offset+len(expr_at(dsn,offset)):]
(work/"cm0.dsn").write_text(dsn)
print("CONTROL_GENERATED_INPUT",json.dumps(dict(footprints=280,lockedPrimitives=sum(t.IsLocked() for t in traces),movablePrimitives=sum(not t.IsLocked() for t in traces),lockedDSNWiresAndVias=dsn.count("(type fix)"),netWidths={str(w):len(n) for w,n in widths.items()},via=via)))
