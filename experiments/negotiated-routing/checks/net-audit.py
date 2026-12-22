"""Check routed terminal membership against the TSX input data, without trusting SRJ names."""

import gzip
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

data = Path(sys.argv[1])
source = Path(__file__).resolve().parents[3] / "full-boards/orangecrab/source.json.gz"
fixture = json.load(gzip.open(source))
board = json.load((data / "circuit.json").open())
groups = json.load((data / "terminal-groups.json").open())
refs = {
    e["source_component_id"]: e["name"]
    for e in board
    if e["type"] == "source_component"
}
pcbrefs = {
    e["pcb_component_id"]: refs[e["source_component_id"]]
    for e in board
    if e["type"] == "pcb_component"
}
contacts = {
    e["source_port_id"]: (
        refs[e["source_component_id"]],
        e["name"].split("_internal_")[0]
        if "pin_number" not in e
        else "pin" + str(e["pin_number"]),
    )
    for e in board
    if e["type"] == "source_port"
}
ports = {
    e["pcb_port_id"]: contacts[e["source_port_id"]]
    for e in board
    if e["type"] == "pcb_port" and e["source_port_id"] in contacts
}
planned = {pin["id"]: g["key"] for g in groups for pin in g["pins"]}
wanted = {net["nativeNet"] for net in fixture["traces"] if len(net["path"]) > 1}
pads = Counter()
for part in fixture["parts"]:
    for pad in part["pads"]:
        if pad["kind"] != "hole":
            pads[part["name"], pad.get("pin"), pad.get("net")] += 1
expected = {(ref, pin): net for ref, pin, net in pads}
seen = Counter()
membership = defaultdict(set)
for pad in board:
    if pad["type"] not in ("pcb_smtpad", "pcb_plated_hole"):
        continue
    pid = pad.get("pcb_port_id")
    if not pid:
        seen[pcbrefs[pad["pcb_component_id"]], None, None] += 1
        continue
    ref, pin = ports[pid]
    net = expected[ref, pin]
    seen[ref, pin, net] += 1
    membership[net].add(planned.get(pid))
resolved = {
    key: next(iter(values))
    for key, values in membership.items()
    if len(values) == 1 and None not in values
}
print(
    f"Verified {sum(seen.values())} conductive pads and {len(resolved)} terminal groups"
)
assert seen == pads, (pads - seen, seen - pads)
assert resolved.keys() == wanted and len(set(resolved.values())) == len(wanted)
(data / "net-membership.json").write_text(json.dumps(resolved, indent=2))
