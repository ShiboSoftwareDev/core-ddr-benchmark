import {readFileSync,writeFileSync} from "node:fs"
const path="bus-solver/lib/routed-bus-lengths/replan-carrier-group.ts"
let s=readFileSync(path,"utf8")
const old='candidates.push({ trace, blockers: copper.conflicts(trace, incumbents) })'
if(!s.includes(old)) throw Error("proposal format moved")
if(process.env.VARIANT==="fewer-blockers"){
  s=s.replace('  for (let attempt = 0; attempt <= 75; attempt++) {', '  let maxBlockers = Infinity\n  while (true) {')
  s=s.replace(old,'const blockers = copper.conflicts(trace, incumbents)\n      if (blockers.length < maxBlockers) candidates.push({trace, blockers})')
  s=s.replace('    const released = new Set(next.candidate.blockers)','    maxBlockers = next.candidate.blockers.length\n    const released = new Set(next.candidate.blockers)')
}
if(process.env.VARIANT==="one-seed")s=s.replace("seeds: [next.candidate.trace, ...seeds]","seeds: [next.candidate.trace]")
writeFileSync(path,s)
