import pathlib, os, json,gzip
from pathlib import Path
phase=os.environ["PHASE"]
if phase=="progress":
    p=Path("progress/accepted.json.gz")
    accepted=json.loads(gzip.decompress(p.read_bytes()))
    print("PROGRESS_STATE",type(accepted).__name__,len(accepted))
    if isinstance(accepted,dict):
        if "traces" not in accepted: raise ValueError(accepted.keys())
        accepted=accepted["traces"]
    assert all("route" in t for t in accepted)
    print("COHORT_ACCEPTED_COPPER",len(accepted),len({t["connection_name"] for t in accepted}))
    # The progressive solver writes the complete accepted board, including its base.
    assert len(accepted)>142
    Path("fresh/phase-99-output.json.gz").write_bytes(gzip.compress(json.dumps({"traces":accepted}).encode()))
else:
    for p in Path("fresh").glob("phase-*-output.json.gz"):
        if int(p.name.split("-")[1])>int(phase):p.unlink()
