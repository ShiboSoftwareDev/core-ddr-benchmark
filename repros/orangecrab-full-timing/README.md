# OrangeCrab's omitted timing relationships

The native 50-net OrangeCrab fixture preserves the original pads, placement,
layers, trace widths and clearances. All ten source timing rules are assessed.
The request compiler omits overlapping physical byte relationships and the
controller-to-RAM clock matching paths when their nets also have termination
taps. This snapshot records a complete, physically clean route before the fix.

Generate it from a fresh default-budget benchmark using an installed Core checkout:

```sh
bun scripts/run.ts --core ../core --circuit orangecrab --out /tmp/orangecrab-before
bun repros/orangecrab-full-timing/render.ts /tmp/orangecrab-before/orangecrab ../core
```

The exporter rejects partial routing, physical findings, missing native terminals
and changes to the ten-rule assessment scope. Timing failures remain visible in
the image and `result.json`. The stacked fix regenerates the same snapshot.
