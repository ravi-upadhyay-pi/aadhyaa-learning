#!/bin/sh
# Copies a built root app directory, creates `.nojekyll`, and writes legacy subpath redirects.
set -eu
out="$1"
root="$2"
stub="$3"
shift 3
mkdir -p "$out"
# Dereference Buck2 output symlinks so static hosts receive real files.
cp -RL "$root/." "$out/"
# Skip Jekyll processing on GitHub Pages.
: > "$out/.nojekyll"
for sub in "$@"; do
  mkdir -p "$out/$sub"
  cp "$stub" "$out/$sub/index.html"
done
