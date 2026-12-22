import { gunzipSync } from "node:zlib"
import { getBusLanesInputFromSrj } from "../../../core/lib/utils/autorouting/get-bus-lanes-input-from-srj"
import { pairCouplingReports } from "../../../bus-lanes-solver/lib/pair-coupling"
import type { Trace } from "../../../bus-lanes-solver/lib/types"

const directory = process.argv[2]
const request = JSON.parse(
  gunzipSync(await Bun.file(`${directory}/memory.json.gz`).bytes()).toString(),
)
const input = getBusLanesInputFromSrj(request)
const elements = await Bun.file(`${directory}/circuit.json`).json()
const traces: Trace[] = elements.filter(
  (item: { type: string }) => item.type === "pcb_trace",
)
for (const trace of traces) {
  for (const point of trace.route) {
    if (point.route_type !== "wire" && point.route_type !== "via")
      throw Error("Unsupported route")
  }
}
const reports = pairCouplingReports({ ...input, traces: [] }, traces)
if (!reports.length || reports.length !== input.differentialPairs?.length)
  throw Error("Missing pair measurements")
console.log(JSON.stringify(reports, null, 2))
if (
  reports.some(
    (report) =>
      !report.matched || report.conductors.some((c) => c.totalLengthMm <= 0),
  )
)
  throw Error("Pair coupling failed")
