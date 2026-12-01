import gzip
import json
from pathlib import Path
def read(name):
    return json.loads(gzip.decompress(Path(name).read_bytes()))
def save(name, value):
    Path(name).write_bytes(gzip.compress(json.dumps(value).encode()))
problem = read("matched/matcher-input.json.gz")
input = problem["input"]
routed = read("matched/traces.json.gz")
report = json.loads(Path("matched/report.json").read_text())
assert report["solved"] and len(input["traces"]) == 29 and len(routed) == 52
save("fresh/phase-1-input.json.gz",input)
save("fresh/phase-1-output.json.gz", {"traces": [*input["traces"], *routed]})
