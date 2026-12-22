import { alignPairs, trimPairs } from "./pair-targets"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildProblem, type Request } from "./routing-input"
import { decodeRoutes } from "./decode-routes"
import { reservePaths } from "./reserve-pair-paths"
import { routePairs } from "./pairs"
import {
  reservations,
  reserveScarceExits,
  type Site,
} from "./reserve-drill-sites"

type GridRequest = {
  directory: string
  problem: ReturnType<typeof buildProblem>
  paths: ReturnType<typeof routePairs>
  deadline: number
  probe: boolean
}

function runGrid({
  directory,
  problem,
  paths,
  deadline,
  probe,
}: GridRequest): string {
  const dest = join(directory, "result")
  const budget = Math.floor(deadline - performance.now())
  if (budget <= 0) throw Error("Board routing budget exhausted")
  const rounds = probe ? "0" : "200"
  const result = Bun.spawnSync(
    [
      join(import.meta.dir, "grid"),
      String(problem.layers.length),
      String(problem.pitch),
      rounds,
      dest,
    ],
    {
      stdin: Buffer.from(reservePaths(problem, paths)),
      stderr: "inherit",
      timeout: budget,
    },
  )
  if (result.exitCode !== 0)
    throw Error(`Board negotiation exited with status ${result.exitCode}`)
  return readFileSync(dest, "utf8")
}

function planPairs(
  request: Request,
  grid: Omit<GridRequest, "paths" | "probe">,
): ReturnType<typeof routePairs> {
  const { problem } = grid
  const pairs = new Set(
    request.phases.flatMap(
      ({ srj }) =>
        srj.differentialPairs?.flatMap((pair) => pair.connectionNames) ?? [],
    ),
  )
  if (!pairs.size) return []
  const before = runGrid({ ...grid, paths: [], probe: true })
  const pairPorts = new Set(
    problem.groups
      .filter((group) =>
        group.requests.some((r) => pairs.has(r.connection.name)),
      )
      .flatMap((group) => group.pins.map((pin) => pin.id)),
  )
  const blocked = new Set<Site>()
  const protectedSites = reserveScarceExits({ before, pairPorts, blocked })
  while (true) {
    const paths = routePairs(request, protectedSites)
    const after = runGrid({ ...grid, paths, probe: true })
    const sites = reservations({ before, after, blocked })
    if (!sites.length) return paths
    protectedSites.push(...sites)
    console.log("Access sites needed", protectedSites.length)
  }
}

type PhaseRoutes = {
  traces: ReturnType<typeof decodeRoutes>[number]
  names: Set<Request["input"]["connections"][number]["name"]>
}

export function plan(request: Request, report: string): PhaseRoutes[] {
  const started = performance.now()
  const problem = buildProblem(request)
  const directory = mkdtempSync(join(tmpdir(), "board-route-"))
  const grid = { directory, problem, deadline: started + 270_000 }
  try {
    let paths = planPairs(request, grid)
    paths = alignPairs({ paths, request, pitch: problem.pitch })
    const output = runGrid({ ...grid, paths, probe: false })
    const stages = decodeRoutes({ output, request, problem })
    paths = trimPairs({ paths, request, copper: stages.flat() })
    for (const trace of paths) {
      const stage = request.phases.findIndex((p) =>
        p.srj.connections.some((c) => c.name === trace.connection_name),
      )
      if (stage < 0) throw Error("Unassigned differential pair")
      stages[stage].push(trace)
    }
    console.log(
      "Fresh solve",
      problem.groups.length,
      "nets",
      stages.flat().length,
      "branches",
      (performance.now() - started) / 1000,
      "seconds",
    )
    writeFileSync(
      join(report, "terminal-groups.json"),
      JSON.stringify(problem.groups),
    )
    return stages
      .map((traces, i) => ({
        traces,
        names: new Set(request.phases[i].srj.connections.map((c) => c.name)),
      }))
      .filter((p) => p.names.size)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}
