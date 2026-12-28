#!/usr/bin/env bash
# Dereferences the built Buck2 `//:site` directory into a standalone folder for Pages upload.
set -euo pipefail
dest="$1"
out="$(buck2 build //:site --show-output | tail -n 1 | awk '{print $NF}')"
rm -rf "$dest"
mkdir -p "$dest"
# Dereference Buck2 output symlinks before uploading the static Pages artifact.
cp -RL "$out/." "$dest/"
