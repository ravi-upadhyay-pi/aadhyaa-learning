#!/bin/sh
# Packages static files into one output directory while preserving relative paths.
set -eu
out="$1"
shift
mkdir -p "$out"
while [ "$#" -ge 2 ]; do
  rel="$1"
  src="$2"
  shift 2
  mkdir -p "$out/$(dirname "$rel")"
  # Dereference Buck2 source symlinks so bundled directories are self-contained.
  cp -L "$src" "$out/$rel"
done
