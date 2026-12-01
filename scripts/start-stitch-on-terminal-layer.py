from pathlib import Path
p=Path("lib/solvers/RouteStitchingSolver/SingleHighDensityRouteStitchSolver3.ts")
s=p.read_text()
s=s.replace("  return distance(terminal, point)","  return distance(terminal, point) + (terminal.z === point.z ? 0 : MAX_TERMINAL_STITCH_GAP_DISTANCE_3)")
p.write_text(s)
