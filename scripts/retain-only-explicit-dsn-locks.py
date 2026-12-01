from pathlib import Path
from collections import Counter
import gzip,json,re
layout=json.loads(gzip.decompress(Path("circuits/icepi.json.gz").read_bytes()))
locked={t["nativeNet"] for t in layout["traces"]}
p=Path("control/cm0.dsn");src=p.read_text()
def end_expr(s,start):
 depth=0
 for m in pattern.finditer(s,start):
  if m[0]=="(":depth+=1
  if m[0]==")":
   depth-=1
   if depth==0:return m.end()
 raise ValueError("missing DSN closing bracket")
pattern=re.compile(r'"(?:[^"\\]|\\.)*"|[()]')
start=src.index("(wiring")
end=end_expr(src,start);block=src[start:end];parts=[];last=0;types=Counter();changed=0
for m in re.finditer(r'\((?:wire|via)\s',block):
 if m.start()<last:continue
 stop=end_expr(block,m.start());s=block[m.start():stop]
 net=re.search(r'\(net\s+(?:"([^"]+)"|([^\s()]+))',s)
 if not net:continue
 name=net[1] or net[2]
 state=re.search(r'\(type\s+([^\s()]+)\)',s)
 types[("timed" if name in locked else "ordinary",state[1] if state else "none")]+=1
 if name in locked:
  assert state and state[1]=="fix",(name,state)
 elif state and state[1]!="normal":
  s=s[:state.start()]+"(type normal)"+s[state.end():];changed+=1
 parts.append(block[last:m.start()]+s);last=stop
parts.append(block[last:])
p.write_text(src[:start]+"".join(parts)+src[end:])
print("DSN_INPUT_LOCKS",json.dumps({str(k):v for k,v in types.items()}),"made movable",changed,flush=True)
struct=src[src.index("(structure"):src.index("(placement")]
print("DSN_GLOBAL_RULES",[struct[m.start():end_expr(struct,m.start())][:600] for m in re.finditer(r'\(rule\s',struct)][:5],flush=True)
