import pcbnew as p,json,gzip,collections,math
from pathlib import Path
b=p.LoadBoard("original/cm0.kicad_pcb")
layout=json.loads(gzip.decompress(Path("circuits/icepi-sbc.json.gz").read_bytes()))
width={n["name"]:n["width"] for n in layout["nets"]}
ddr=collections.Counter();other=collections.Counter();vias=collections.Counter();escapes=[]
wanted={"Net-(U2-ZQ)","VREF","Net-(U1A-SZQ)","/H3/PWR_DRAM","Net-(U22-VDDI)","+3V3_AVCC","+3V3_IO","/H3/SD_D2","/H3/SD_DET","/H3/EPHY_TX+","/H3/eMMC_D2","/H3/SDIO_D1","VDD_CPUS","/H3/X32KO","/H3/PWR_CPUFB","/H3/BT_HOST_WAKE","/H3/KEYADC","/GPIO/GPIO10","/GPIO/GPIO24","/H3/RECOVERY"}
for t in b.GetTracks():
 if isinstance(t,p.PCB_VIA):vias[t.GetViaType()]+=1
 else:
  group=ddr if t.GetNetname().startswith("/DDR3/") else other
  group[b.GetLayerName(t.GetLayer())]+=t.GetLength()/1e6
for fp in b.GetFootprints():
 if fp.GetReference() not in ["U1","U2","U22"]:continue
 for pad in fp.Pads():
  n=pad.GetNetname()
  if n not in wanted:continue
  touch=b.GetConnectivity().GetConnectedTracks(pad)
  widths=sorted({round(t.GetWidth()/1e6,6) for t in touch if not isinstance(t,p.PCB_VIA)})
  viaInPad=sum(isinstance(t,p.PCB_VIA) and pad.HitTest(t.GetPosition()) for t in touch)
  escapes.append(dict(part=fp.GetReference(),pad=pad.GetNumber(),net=n,nominal=width.get(n),surfaceWidths=widths,viaInPad=viaInPad))
print("ORIGINAL_USED_COPPER",json.dumps({"DDR":ddr,"other":other,"viaTypes":vias}))
print("ORIGINAL_ESCAPES",json.dumps(escapes))
Path("original/pad-escape-properties.json").write_text(json.dumps(escapes,indent=2))
