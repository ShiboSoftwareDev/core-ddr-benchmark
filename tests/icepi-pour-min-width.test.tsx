import { expect, test } from "bun:test"
import { Children, isValidElement } from "react"
import { IcePiSbc } from "../circuits/icepi-sbc"

test.failing(
  "the full iCE/Pi board requests each zone's KiCad minimum copper width",
  () => {
    const children = Children.toArray(IcePiSbc().props.children)
    const pours = children.flatMap((child) =>
      isValidElement<{ connectsTo: string; minWidth?: number }>(child) &&
      child.type === "copperpour"
        ? [child.props]
        : [],
    )
    expect(pours).toHaveLength(36)
    for (const pour of pours) {
      expect(pour.minWidth, pour.connectsTo).toBe(
        pour.connectsTo === "net.GND" ? 0.15 : 0.25,
      )
    }
  },
)
