#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
output="$(realpath -m "${1:-../../results/orangecrab}")"
core="$(realpath ../../../core)"
mkdir -p "$(dirname "$output")"
g++ -std=c++20 -O3 -Wall -Wextra -Werror negotiated-grid.cpp -o grid
bun test ./*.test.ts ./*.check.ts
timeout -k 3s 300s bun --tsconfig-override="$core/tsconfig.json" run.ts "$output"
bash verify.sh "$output"
