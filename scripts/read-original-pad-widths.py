import collections
import json
import pcbnew as pcb

board = pcb.LoadBoard("native/cm0.kicad_pcb")
geometry = board.GetConnectivity()
for part in board.GetFootprints():
    if part.GetReference() not in {"U1", "U2", "U22"}: continue
    rows=[]
    for pad in part.Pads():
        net=pad.GetNetname()
        if not net or "/DDR3/" in net: continue
        widths=sorted({round(pcb.ToMM(t.GetWidth()),5) for t in geometry.GetConnectedTracks(pad) if t.GetClass()=="PCB_TRACK"})
        rows.append([net,pad.GetNumber(),widths,round(pcb.ToMM(pad.GetSize().x),4)])
    print("AS_BUILT_PAD_EXITS",part.GetReference(),json.dumps(rows))
