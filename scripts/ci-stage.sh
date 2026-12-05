#!/usr/bin/env bash
# Live beat: push a branch where "an agent" added a dependency it made up, and watch CircleCI go red on the board.
# Works in a throwaway git worktree, so your checkout and running server are never touched.
#
#   bash scripts/ci-stage.sh             push stage/agent-dep-HHMMSS with anthropic-ai-sdk (lookalike, does not exist)
#   bash scripts/ci-stage.sh some-name   pick the dependency
#   bash scripts/ci-stage.sh --clean     delete the stage/agent-dep-* branches from origin and locally
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "${1:-}" = "--clean" ]; then
  for b in $(git branch --format='%(refname:short)' --list 'stage/agent-dep-*'); do
    git push -q origin --delete "$b" 2>/dev/null || true
    git branch -q -D "$b"
  done
  echo "stage branches removed"
  exit 0
fi

name="${1:-anthropic-ai-sdk}"
branch="stage/agent-dep-$(date +%H%M%S)"
dir="$(mktemp -d)"
git worktree add -q -b "$branch" "$dir" HEAD
node scripts/ci-poison.mjs "$dir" "$name"
git -C "$dir" commit -q -am "agent: add $name for the Claude client"
git -C "$dir" push -q -u origin "$branch"
git worktree remove --force "$dir"
echo "pushed $branch: CircleCI's vault gate should go red in about a minute"
