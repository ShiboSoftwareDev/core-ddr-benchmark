from pathlib import Path
p=Path("lib/solvers/copper-pour/manifold-geometry-adapter.ts");s=p.read_text()
pos=s.index("export const offsetCrossSection")
s=s[:pos]+s[pos:].replace("margin <= 0","margin === 0",1);p.write_text(s)
p=Path("lib/solvers/CopperPourPipelineSolver.ts");s=p.read_text().replace("const solidPour = removeTinyIslands(","const clearedPour = removeTinyIslands(")
s=s.replace("      const finalPour = region.crosshatch","""      const width=region.minWidth??0
      const solidPour=width>0?intersectCrossSections(clearedPour,offsetCrossSection(offsetCrossSection(clearedPour,-width/2,"Round"),width/2,"Round")):clearedPour
      const finalPour = region.crosshatch""")
p.write_text(s)