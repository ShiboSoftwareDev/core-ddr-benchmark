#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
output="${1:?Expected an output directory}"
if [[ -n "${PYTHONOPTIMIZE:-}" ]]; then
  echo "Python assertions must be enabled" >&2
  exit 1
fi
bun ../../scripts/assess.ts "$(realpath ../../../core)" orangecrab "$output"
bun check-pairs.ts "$output" > "$output/exported-pairs.json"
python3 checks/net-audit.py "$output"
python3 checks/verify-export.py "$output"
python3 checks/audit-carriers.py "$output"
python3 checks/return_paths.py "$output"
python3 checks/accept.py "$output"
