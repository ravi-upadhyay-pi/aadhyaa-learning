#!/usr/bin/env bash
# Publishes a staged static site directory as a clean commit on the `gh-pages` branch.
set -euo pipefail
site_dir="$1"
cd "$site_dir"
git init -b gh-pages
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A
git commit -m "Deploy site from ${GITHUB_SHA}"
git push -f "https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" gh-pages
