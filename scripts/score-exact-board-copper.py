from pathlib import Path
p=Path("lib/autorouter-pipelines/AutoroutingPipeline9_PreloadedTraceGraph/Pipeline9JointDrcRepairSolver.ts")
s=p.read_text()
assert s.count("includeBoardClearance: true,")==2
p.write_text(s.replace("includeBoardClearance: true,","includeBoardClearance: true,\n      clearanceTolerance: 1e-9,"))
