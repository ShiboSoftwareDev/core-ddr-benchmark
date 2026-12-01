from pathlib import Path
d=Path("node_modules/high-density-repair03/lib/solvers/GlobalDrcForceImproveSolver")
p=d/"GlobalDrcForceImproveSolver.ts"
lines=p.read_text().splitlines();out=[];capture=False
for i,line in enumerate(lines):
    out.append(line)
    if "bestTopologyCandidate = {" in line: capture=True
    elif capture and "routes:" in line:
        out.append(line[:len(line)-len(line.lstrip())]+f'__trial: "L{i+1}",')
        capture=False
    elif "bestRoutes = bestTopologyCandidate.routes" in line:
        out.append('        globalThis.inspectNativeTrial?.(bestRoutes,"topology "+bestTopologyCandidate.__trial)')
    elif "bestRoutes = materializedCandidateRoutes" in line or "bestRoutes = broadCandidateRoutes" in line:
        out.append(f'        globalThis.inspectNativeTrial?.(bestRoutes,"accepted L{i+1}")')
p.write_text("\n".join(out)+"\n")
p=d/"GlobalDrcBranchPortfolioSolver.ts";s=p.read_text()
sig="  override getOutput() {"
s=s.replace(sig,sig+'\n    globalThis.inspectNativeTrial?.(this.outputHdRoutes,"portfolio "+this.phase)')
p.write_text(s)
