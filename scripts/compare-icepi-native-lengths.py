from pathlib import Path
import json
import gzip
import pcbnew as pcb

read = lambda p: json.loads(gzip.decompress(Path(p).read_bytes()))
board=pcb.LoadBoard("native/cm0.kicad_pcb")
board.GetDesignSettings().m_UseHeightForLengthCalcs=False
board.BuildConnectivity()
audit=json.loads(Path("native/verification.json").read_text())
srj=read("fresh/phase-1-input.json.gz")
circuit=read("fresh/circuit.json.gz")
layout=read("circuits/icepi-sbc.json.gz")
names={n["selectorName"]:n["name"] for n in layout["nets"]}
nets={n["source_net_id"]:names[n["name"]] for n in circuit if n["type"]=="source_net"}
measured={}
for conn in srj["connections"]:
    name=conn["name"]
    native=nets[name]
    if len(conn["pointsToConnect"]) != 2:
        measured[name]=audit["lengths"][native]
        continue
    tracks=[t for t in board.GetTracks() if t.GetNetname()==native]
    via_lengths=0
    wire_total=sum(t.GetLength() for t in tracks if not isinstance(t,pcb.PCB_VIA))/1e6
    track=next(t for t in tracks if not isinstance(t,pcb.PCB_VIA))
    ks=board.GetTrackLength(track)
    mm=ks[1]/1e6
    measured[name]=mm
    print("NATIVE_NET_LENGTH",native,"KICAD",round(mm,6),"CONNECTED_SHORTEST",round(audit["lengths"][native],6),"WIRE_SUM",round(wire_total,6))
def reports(lengths):
    out=[]
    for bus in srj["buses"]:
        members=[lengths[n] for n in bus["connectionNames"]]
        refs=[lengths[n] for n in bus.get("referenceConnectionNames",[])]
        mode=bus.get("skewReference","range")
        skew=max(members+refs)-min(members+refs)
        if mode=="references" and refs: skew=max(abs(m-r) for m in members for r in refs)
        if mode=="mean":
            center=sum(refs or members)/len(refs or members)
            skew=max(abs(x-center) for x in members)
        limit=bus.get("maxLengthSkew")
        passed=(not limit or skew<=limit+1e-6) and min(members)>=bus.get("minLength",0)-1e-6 and max(members)<=bus.get("maxLength",1e6)+1e-6
        out.append({"name":bus.get("name",bus["busId"]),"passed":passed,"mm":skew,"skewLimit":limit,"min":bus.get("minLength"),"max":bus.get("maxLength"),"mode":mode})
    return out
for label,lengths in [("KICAD_TRACK_LENGTH",measured),("GRAPH_SHORTEST",{n:audit["lengths"][nets[n]] for n in measured})]:
    rows=reports(lengths)
    print(label,json.dumps({"pass":sum(b["passed"] for b in rows),"of":len(rows),"failed":[b for b in rows if not b["passed"]]}))
