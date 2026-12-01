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
pos=s.index("  route.route = movedRoute",start)
s=s[:pos]+'''  if (hasRetracedCopper(movedRoute) && !hasRetracedCopper(originalPoints)) return false
'''+s[pos:]
s=s[:start]+'''const hasRetracedCopper = (points: MutableRoute["route"]) => {
  for (let i=1;i<points.length;i++){
    const a=points[i-1]!,b=points[i]!
    if (a.z!==b.z||a.toNextSegmentType)continue
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
    if(len<1e-7)continue
    for(let j=1;j<i;j++){
      const c=points[j-1]!,d=points[j]!
      if(a.z!==c.z||c.z!==d.z||c.toNextSegmentType)continue
      if(Math.abs((c.x-a.x)*dy-(c.y-a.y)*dx)>1e-7*len ||
          Math.abs((d.x-a.x)*dy-(d.y-a.y)*dx)>1e-7*len)continue
      const u=((c.x-a.x)*dx+(c.y-a.y)*dy)/len
      const v=((d.x-a.x)*dx+(d.y-a.y)*dy)/len
      if(Math.min(len,Math.max(u,v))-Math.max(0,Math.min(u,v))>1e-6)return true
    }
  }
  return false
}

'''+s[start:]
p.write_text(s)
