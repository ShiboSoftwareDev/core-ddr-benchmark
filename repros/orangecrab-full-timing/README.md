# OrangeCrab timing requests

The native 50-net OrangeCrab fixture retains the original pads, placement,
layers, trace widths, clearances, net terminals and timing rules.

The request compiler now keeps overlapping physical-byte relationships with
literal source classes and routes buses that share signals in one phase. The
terminated clock uses existing named controller-to-RAM traces for matching;
both original resistor taps remain connected in the remaining-routing phase.
Named traces are selected by their canonical electrical net before checking
actual copper connectivity. Removing a real termination tap still fails.

| Default shared 120-second benchmark | Before | After |
| --- | ---: | ---: |
| Connected native nets | 50/50 | 50/50 |
| Source timing rules met | 0/10 | 10/10 |
| Original skew groups preserved | 0/6 | 6/6 |
| Physical findings | 0 | 0 |
| Total render budget consumed | 120.09 s | 109.60 s |

These isolated controls use the published Core 0.0.2505 bundle (Bus 0.0.70),
autorouter 0.0.1165 and checks 0.0.285. The successful matching attempt takes
36.75 seconds after the untuned route. Competing benchmark processes exhausted
the matching remainder in the all-ten run; its retained routes and physical
findings were identical on all ten boards. No timeout or attempt-order changes
are part of the fix.

Generate the illustration from a fresh default-budget benchmark:

```sh
bun scripts/run.ts --core ../core --circuit orangecrab --out /tmp/orangecrab-after
bun repros/orangecrab-full-timing/render.ts /tmp/orangecrab-after/orangecrab ../core
```

The exporter requires complete, physically clean routing and the same ten-rule
scope. It crops the illustration to the unchanged native DDR pads with room for
detours; routing still uses the original full board. The repro commit stores the
before image; the fix updates the same snapshot and records every timing result.
