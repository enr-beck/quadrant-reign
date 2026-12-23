#!/bin/bash
# Checks that must pass before a PR: the same as the jobs in .github/workflows/ci.yml
# (architecture rules, typecheck, unit tests, web build). The Playwright suite is too slow
# for this and runs on GitHub (.github/workflows/e2e.yml).
# Runs from a fresh clone on Ubuntu (cloud sessions, CI) and in Git Bash on Windows.
# Usage: bash scripts/check.sh   (exit code 0 = everything passed)
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

failed=()
step() {
  local name="$1" start=$SECONDS
  shift
  echo "=== $name"
  if "$@"; then
    echo "--- ok: $name ($((SECONDS - start)) s)"
  else
    echo "--- FAIL: $name ($((SECONDS - start)) s)"
    failed+=("$name")
  fi
}

# Install dependencies only when node_modules is missing or older than the lock file.
if [ ! -f node_modules/.package-lock.json ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  step "npm ci" bash -c 'npm ci --no-audit --no-fund 2>&1 | tail -5'
fi

architecture() {
  local fail=0 hits
  if grep -rnE 'Math\.random' packages/game-core/src; then
    echo "Math.random in game-core - use the seeded PRNG from GameState"; fail=1
  fi
  if grep -rnE '\b(window|document|localStorage|sessionStorage)\.' packages/game-core/src; then
    echo "DOM API in game-core"; fail=1
  fi
  if grep -rnE "from ['\"](react|react-dom|ws|node:[a-z/]+|fs|path|os|crypto|http|https)['\"]" packages/game-core/src; then
    echo "React, Node or network import in game-core"; fail=1
  fi
  # Color values in declarations outside the :root block (hex, rgb(a), hsl(a)). awk only drops the
  # :root block and grep does the matching, because mawk (Ubuntu default awk) cannot compile this regex.
  hits=$(awk '/^:root/{inroot=1} inroot&&/^\}/{inroot=0;next} !inroot {print FILENAME ":" FNR "\t" $0}' apps/web/src/*.css |
    grep -E $'\t.*:[^;{]*(#[0-9a-fA-F]{3,8}([^0-9a-zA-Z_-]|$)|rgba?\\(|hsla?\\()')
  if [ -n "$hits" ]; then
    echo "$hits"; echo "Fixed color outside :root - add it to apps/web/src/theme/themes.ts for all themes"; fail=1
  fi
  if ls planning | grep -E '^phase-[0-9]+-' | grep -vE '^phase-[0-9]{3}-'; then
    echo "Rename the phase plan file to a three-digit number, e.g. planning/phase-101-<name>.md"; fail=1
  fi
  return $fail
}

step "architecture rules" architecture
step "typecheck" bash -c 'npm run typecheck 2>&1 | tail -30; exit ${PIPESTATUS[0]}'
step "unit tests" bash -c 'npm test 2>&1 | tail -40; exit ${PIPESTATUS[0]}'
step "web build" bash -c 'npm run build -w apps/web 2>&1 | tail -15; exit ${PIPESTATUS[0]}'
step "deploy dry run" bash -c 'bash deploy/test-deploy.sh 2>&1 | tail -15; exit ${PIPESTATUS[0]}'

echo
if [ ${#failed[@]} -eq 0 ]; then
  echo "All checks passed."
  exit 0
fi
echo "Failed checks:"
printf -- '- %s\n' "${failed[@]}"
exit 1
