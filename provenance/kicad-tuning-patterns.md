# Saved KiCad tuning settings are not whole-net DRC rules

KiCad 8.0.9's [matched-length DRC provider](https://github.com/KiCad/kicad-source-mirror/blob/8.0.9/pcbnew/drc/drc_test_provider_matched_length.cpp#L269) obtains length, skew and via-count constraints through `EvalRules`. A generated tuning pattern saves the interactive tool's target and override settings; it does not create a whole-net rule. The [pattern serializer](https://github.com/KiCad/kicad-source-mirror/blob/3092c2044b072bde66177b201cbef450cdc84d42/pcbnew/generators/pcb_tuning_pattern.cpp#L1958) writes those settings separately.

The old importer promoted seven such settings: one A13 length window, three i.MX6 signed tuning offsets, and the iCEPi pair target plus two length windows. This is not equivalent to importing the project's DRC rules. For example, the original iCEPi full clock paths measure 23.919309 and 23.930118 mm, while the saved interactive window was promoted to a 26.9–27.1 mm whole-net requirement.

The extractor now ignores generated interactive tuning settings uniformly. All 92 formal, manufacturer and original-matching constraints remain byte-for-byte unchanged, including their severities, endpoints and limits. Their source files were downloaded from the pinned revisions and checksum-verified during [regeneration and --check](https://github.com/tscircuit/core/actions/runs/47936185279). Geometry, routing phases, net membership and clearances are unchanged.

The ordinary iCEPi TSX clock pair now uses the documented Allwinner 0.254 mm bound. The discarded 0.1 mm setting was also tested conservatively in the separate routing investigation: it did not need to be widened to obtain the local 50/50 connectivity result. That experiment still has timing failures and is not proof that every DDR requirement passes.

Benchmark results from before this correction must not be compared directly as solver-only gains. Install this same corrected fixture revision on both sides and report connectivity, physical DRC and matching separately.
