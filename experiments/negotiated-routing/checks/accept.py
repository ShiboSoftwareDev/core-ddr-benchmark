"""Require a complete physical board as well as the independent DDR checks."""

import json
import sys
from pathlib import Path

directory = Path(sys.argv[1])


def read(filename):
    return json.loads((directory / filename).read_text())


assessment = read("assessment.json")
physical = read("physical.json")
carriers = read("carrier-audit.json")
pairs = read("exported-pairs.json")
constraints = assessment["ddrConstraints"]
assert physical["connected"] == physical["requested"] == 152
assert physical["castellatedPins"] == 28
assert physical["keepoutRectangles"] == 6 and physical["shapes"]["pour"] == 1
assert assessment["connectedNets"] == assessment["requestedNets"] == 50
assert not assessment["geometryErrors"]
assert not any(assessment["findings"].values()), assessment["findings"]
assert carriers["traces"] == 49
assert len(constraints) == 10 and all(c["status"] == "met" for c in constraints)
assert len(pairs) == 3 and all(pair["matched"] for pair in pairs)
print("All 152 nets connected, 10 length groups and 3 pairs within limits")
