import { Fragment, type ReactElement } from "react"

// The full-board export already uses right-handed PCB axes (+X right,
// +Y up) in mm. Pad centers and polygon vertices are footprint-local.
// Component positions are board coordinates. Rotations are applied once.
type NativePad = {
  net?: string
  name: string
  pin: string | null
  kind: "hole" | "plated" | "smd"
  shape: string
  x: number
  y: number
  width: number
  height: number
  rotation: number
  layers: string[]
  drillWidth?: number
  drillHeight?: number
  cornerRadius?: number
  points?: { x: number; y: number }[]
}

export type NativePartData = {
  name: string
  value: string
  x: number
  y: number
  layer: "top" | "bottom"
  allowOffBoard?: boolean
  pinLabels: Record<string, string[]>
  pads: NativePad[]
}

function renderPad(part: NativePartData, pad: NativePad): ReactElement {
  const place = {
    name: pad.name,
    pcbX: pad.x,
    pcbY: pad.y,
    portHints: pad.pin ? [pad.pin] : [],
  }
  if (pad.kind === "hole") {
    if (pad.drillWidth === undefined || pad.drillHeight === undefined)
      throw new Error(`Missing native drill for ${part.name}.${pad.name}`)
    if (pad.drillWidth === pad.drillHeight)
      return <hole {...place} shape="circle" diameter={pad.drillWidth} />
    return (
      <hole
        {...place}
        shape="pill"
        width={pad.drillWidth}
        height={pad.drillHeight}
        pcbRotation={pad.rotation}
      />
    )
  }
  if (pad.kind === "plated") {
    if (pad.drillWidth === undefined || pad.drillHeight === undefined)
      throw new Error(`Missing native drill for ${part.name}.${pad.name}`)
    if (pad.shape === "circle")
      return (
        <platedhole
          {...place}
          shape="circle"
          outerDiameter={pad.width}
          holeDiameter={pad.drillWidth}
        />
      )
    if (pad.shape === "oval")
      return (
        <platedhole
          {...place}
          shape="pill"
          outerWidth={pad.width}
          outerHeight={pad.height}
          holeWidth={pad.drillWidth}
          holeHeight={pad.drillHeight}
          pcbRotation={pad.rotation}
        />
      )
    if (pad.drillWidth === pad.drillHeight)
      return (
        <platedhole
          {...place}
          shape="circular_hole_with_rect_pad"
          rectPadWidth={pad.width}
          rectPadHeight={pad.height}
          holeDiameter={pad.drillWidth}
          rectBorderRadius={pad.cornerRadius}
          pcbRotation={pad.rotation}
        />
      )
    return (
      <platedhole
        {...place}
        shape="pill_hole_with_rect_pad"
        rectPadWidth={pad.width}
        rectPadHeight={pad.height}
        holeWidth={pad.drillWidth}
        holeHeight={pad.drillHeight}
        rectBorderRadius={pad.cornerRadius}
        pcbRotation={pad.rotation}
      />
    )
  }
  const layer = pad.layers[0]
  if (layer !== "top" && layer !== "bottom")
    throw new Error(`Unsupported native SMT layer for ${part.name}.${pad.name}`)
  if (pad.shape === "circle")
    return (
      <smtpad {...place} layer={layer} shape="circle" radius={pad.width / 2} />
    )
  if (pad.shape === "custom") {
    if (!pad.points)
      throw new Error(`Missing native polygon for ${part.name}.${pad.name}`)
    return (
      <smtpad {...place} layer={layer} shape="polygon" points={pad.points} />
    )
  }
  if (pad.shape === "oval")
    return (
      <smtpad
        {...place}
        layer={layer}
        shape="rotated_pill"
        width={pad.width}
        height={pad.height}
        radius={Math.min(pad.width, pad.height) / 2}
        ccwRotation={pad.rotation}
      />
    )
  return (
    <smtpad
      {...place}
      layer={layer}
      shape="rotated_rect"
      width={pad.width}
      height={pad.height}
      cornerRadius={pad.cornerRadius}
      ccwRotation={pad.rotation}
    />
  )
}

export function NativePart({
  part,
  noConnect,
}: {
  part: NativePartData
  noConnect?: string[]
}): ReactElement {
  return (
    <chip
      name={part.name}
      allowOffBoard={part.allowOffBoard}
      manufacturerPartNumber={part.value}
      pinLabels={part.pinLabels}
      noConnect={noConnect}
      pcbX={part.x}
      pcbY={part.y}
      layer={part.layer}
      noSchematicRepresentation
      footprint={
        <footprint originalLayer={part.layer}>
          {part.pads.map((pad) => (
            <Fragment key={pad.name}>{renderPad(part, pad)}</Fragment>
          ))}
        </footprint>
      }
    />
  )
}
