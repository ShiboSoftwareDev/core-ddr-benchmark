import { createHash } from "node:crypto"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import type { AnyCircuitElement } from "circuit-json"
import type { Assessment, Progress } from "../../scripts/types"
import { physicalDrcIssues } from "../../scripts/route-quality"

const [resultDirectory, coreDirectory, destination = import.meta.dir] =
  process.argv.slice(2)
if (!resultDirectory || !coreDirectory)
  throw new Error(
    "Usage: bun render.ts <completed OrangeCrab result> <core checkout> [output]",
  )
const assessment: Assessment = JSON.parse(
  readFileSync(resolve(resultDirectory, "assessment.json"), "utf8"),
)
const progress: Progress = JSON.parse(
  readFileSync(resolve(resultDirectory, "progress.json"), "utf8"),
)
if (
  !progress.renderCompleted ||
  progress.errors.length ||
  progress.phases.some((phase) => phase.status !== "completed")
)
  throw new Error("Snapshot requires a completed render")
if (
  assessment.requestedNets !== 50 ||
  assessment.connectedNets !== 50 ||
  assessment.geometryErrors.length ||
  physicalDrcIssues(assessment)
)
  throw new Error(
    "Snapshot requires all 50 native nets and clean physical geometry",
  )
const checks =
  assessment.ddrConstraints?.filter(
    (check) => (check.severity ?? "error") === "error",
  ) ?? []
if (checks.length !== 10)
  throw new Error("Original OrangeCrab timing scope changed")
const matched = checks.filter((check) => check.status === "met").length
const preserved = Object.values(assessment.ddrSkew ?? {}).filter(
  (group) => group.matchingStatus === "preserved",
).length
const encoded = readFileSync(resolve(resultDirectory, "circuit.json"), "utf8")
const circuit: AnyCircuitElement[] = JSON.parse(encoded)
const { convertCircuitJsonToPcbSvg } = await import(
  resolve(coreDirectory, "node_modules/circuit-to-svg/dist/index.js")
)
// Crop the image to the unchanged native DDR pads, with room for detours.
// This affects the illustration only; routing uses the original full board.
const pads = circuit.filter((row) => row.type === "pcb_port")
const viewport = {
  minX: Math.min(...pads.map((pad) => pad.x)) - 4,
  minY: Math.min(...pads.map((pad) => pad.y)) - 4,
  maxX: Math.max(...pads.map((pad) => pad.x)) + 4,
  maxY: Math.max(...pads.map((pad) => pad.y)) + 4,
}
const board = convertCircuitJsonToPcbSvg(
  circuit.filter((row) => row.type !== "pcb_note_text"),
  {
    viewport,
    width: 1200,
    height: 900,
    backgroundColor: "white",
    shouldDrawErrors: false,
    shouldDrawRatsNest: false,
    showPcbGroups: false,
    showDebugObjects: false,
    showErrorsInTextOverlay: false,
  },
)
const color = matched === checks.length ? "#286637" : "#aa3030"
const header = `<text x="24" y="32" font-family="sans-serif" font-size="22" fill="${color}">OrangeCrab DDR3: 50/50 connected; physical DRC: 0; timing: ${matched}/10</text><text x="24" y="61" font-family="sans-serif" font-size="17">Original skew preserved: ${preserved}/6. Native geometry and design rules.</text>`
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="980" viewBox="0 0 1200 980"><rect width="1200" height="980" fill="white"/>${header}${board.replace("<svg ", '<svg x="0" y="80" ')}</svg>`
mkdirSync(destination, { recursive: true })
writeFileSync(resolve(destination, "board.snap.svg"), svg)
writeFileSync(
  resolve(destination, "result.json"),
  JSON.stringify(
    {
      connected: assessment.connectedNets,
      requested: assessment.requestedNets,
      physicalFindings: physicalDrcIssues(assessment),
      timingRulesMet: matched,
      timingRules: checks.length,
      originalSkewGroupsPreserved: preserved,
      circuitSha256: createHash("sha256").update(encoded).digest("hex"),
      timing: checks.map(({ name, status, actualSkewMm, maxLengthSkew }) => ({
        name,
        status,
        actualSkewMm,
        maxLengthSkew,
      })),
    },
    null,
    2,
  ) + "\n",
)
