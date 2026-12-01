from pathlib import Path
p=Path("core/lib/utils/autorouting/getSimpleRouteJsonFromCircuitJson.ts")
s=p.read_text()
before="  return {\n    simpleRouteJson: {\n      bounds,"
assert s.count(before)==1
p.write_text(s.replace(before,'''  const stackup = board && db.pcb_stackup.getWhere({ pcb_board_id: board.pcb_board_id })
  const copperLayerDepthsMm: Record<string, number> = {}
  let materialThickness = 0
  for (const layer of stackup?.layers ?? []) {
    if (layer.layer_type === "soldermask") continue
    if (layer.thickness === undefined) break
    if (layer.layer_type === "copper")
      copperLayerDepthsMm[layer.layer] = materialThickness + layer.thickness / 2
    materialThickness += layer.thickness
  }

  return {
    simpleRouteJson: {
      ...(Object.keys(copperLayerDepthsMm).length === board?.num_layers ? { copperLayerDepthsMm } : {}),
      bounds,'''))
p=Path("core/lib/utils/autorouting/SimpleRouteJson.ts")
s=p.read_text()
assert s.count("  layerCount: number")==1
p.write_text(s.replace("  layerCount: number","  layerCount: number\n  copperLayerDepthsMm?: Record<string, number>"))
