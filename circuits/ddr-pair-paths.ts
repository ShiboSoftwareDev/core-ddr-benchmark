import { getDdrGroupLimit } from "./ddr-constraints"
import { getDdrSkewGroups } from "./ddr-signals"

type NativeSource = Parameters<typeof getDdrSkewGroups>[0]
type NativeTrace = NativeSource["traces"][number] & { width: number }
type NativeTraceName = NativeTrace["name"]

export interface DdrPairPath {
  name: string
  nativeTraceName: NativeTraceName
  from: string
  to: string
  width: number
  taps: string[]
}

export interface DdrPairPaths {
  name: string
  maxLengthSkew: number
  paths: [DdrPairPath, DdrPairPath]
}

/** Select the measured controller-to-RAM paths, retaining every termination
 * terminal as a separate branch. Series and shared multi-memory paths retain
 * their existing unsupported assessment until they have an explicit model. */
export function getDdrPairPaths(
  source: Omit<NativeSource, "traces"> & { traces: NativeTrace[] },
): DdrPairPaths[] {
  const groups = getDdrSkewGroups(source).filter(
    (group) => group.signals.length === 2,
  )
  const memoryCountByTrace = new Map<NativeTraceName, number>()
  for (const group of groups) {
    for (const signal of group.signals) {
      for (const [traceName] of signal.sections) {
        memoryCountByTrace.set(
          traceName,
          (memoryCountByTrace.get(traceName) ?? 0) + 1,
        )
      }
    }
  }
  const pairs: DdrPairPaths[] = []
  for (const group of groups) {
    const limit = getDdrGroupLimit(source.id, group.signals)
    if (
      !limit ||
      limit.limitSeverity === "ignore" ||
      limit.limitSeverity === "warning"
    )
      continue
    if (!group.signals.every((signal) => signal.sections.length === 1)) continue
    const sections = group.signals.map((signal) => signal.sections[0])
    if (sections.some(([traceName]) => memoryCountByTrace.get(traceName) !== 1))
      continue
    const members = sections.map(
      ([traceName]) => source.traces.find((trace) => trace.name === traceName)!,
    )
    if (members.every((trace) => trace.path.length === 2)) continue
    const name = `DDR_${group.name.replace(/\W/g, "_")}`
    const paths = sections.map(
      ([traceName, from, to], index): DdrPairPath => ({
        name: `${name}_${index}`,
        nativeTraceName: traceName,
        from,
        to,
        width: members[index].width,
        taps: members[index].path.filter(
          (selector) => selector !== from && selector !== to,
        ),
      }),
    ) as [DdrPairPath, DdrPairPath]
    pairs.push({ name, maxLengthSkew: limit.maxSkewMm, paths })
  }
  return pairs
}
