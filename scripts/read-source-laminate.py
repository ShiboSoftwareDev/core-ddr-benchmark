from pathlib import Path
import re,json
def sexpr_at(text,start):
    depth=0
    for m in re.finditer(r'"(?:[^"\\]|\\.)*"|[()]',text[start:]):
        token=m[0]
        if token=='(': depth+=1
        if token==')':
            depth-=1
            if depth==0: return text[start:start+m.end()]
    raise ValueError("Incomplete stackup expression")
board_text=Path("laminate-board.kicad_pcb").read_text()
start=board_text.find("(stackup")
heights={}
if start>=0:
    block=sexpr_at(board_text,start)
    layer_depth=0
    names_to_ids={"F.Cu":"top","In1.Cu":"inner1","In2.Cu":"inner2","B.Cu":"bottom"}
    for match in re.finditer(r'\(layer\s+"([^"]+)"',block):
        record=sexpr_at(block,match.start())
        depth=sum(float(v) for v in re.findall(r'\(thickness\s+([\d.Ee+-]+)',record))
        name=match[1]
        if name in names_to_ids: heights[names_to_ids[name]]=layer_depth+depth/2
        layer_depth+=depth
assert len(heights)==4,heights
Path("layer-depths.json").write_text(json.dumps({layer:depth-heights["top"] for layer,depth in heights.items()}))
