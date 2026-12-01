from pathlib import Path
p=Path("node_modules/high-density-repair03/lib/solvers/GlobalDrcForceImproveSolver/solverHelpers.ts")
s=p.read_text()
start=s.index("export const applySafeTraceLayerMoveForError")
pos=s.index("  for (let index = 1; index < movedRoute.length - 1;",start)
s=s[:pos]+'''  // A terminal escape can land past several short points on the moved span.
  // Reversing along collinear copper adds a loop without reaching a new location.
  for (let i=1;i+1<movedRoute.length;){
    const a=movedRoute[i-1]!,b=movedRoute[i]!,c=movedRoute[i+1]!
    if(a.z!==b.z||b.z!==c.z||a.toNextSegmentType||b.toNextSegmentType||b.pcb_port_id){i++;continue}
    const ax=b.x-a.x,ay=b.y-a.y,bx=c.x-b.x,by=c.y-b.y
    const cross=ax*by-ay*bx,dot=ax*bx+ay*by
    if(dot<0 && Math.abs(cross)<=1e-8*Math.max(Math.hypot(ax,ay),Math.hypot(bx,by))){
      movedRoute.splice(i,1)
      i=Math.max(1,i-1)
    }else{i++}
  }

'''+s[pos:]
p.write_text(s)
