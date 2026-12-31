#!/usr/bin/env bash
# Turns the output of deploy/deploy.sh into a table of the worlds for the page of the run on GitHub, called by
# .github/workflows/deploy-server-run.yml after every deployment, also after a failed one:
#
#   bash deploy/deploy-summary.sh <output of deploy.sh> <version> <target>
#
# Reads the lines "WORLD=<id>|<channel>|<version before>|<server>|<web interface>|<result>". deploy/test-deploy.sh checks it.
set -euo pipefail

LOG=${1:?usage: deploy-summary.sh <output of deploy.sh> <version> <target>}
VERSION=${2:?missing version}
TARGET=${3:?missing target}

echo "## Deployment of $VERSION (target $TARGET)"
echo
if ! grep -q '^WORLD=' "$LOG" 2>/dev/null; then
  echo "No result for the worlds: the deployment stopped early or the connection broke. The log says how far it got."
  exit 0
fi
echo "| World | Channel | Before | Server | Web interface | Result |"
echo "|---|---|---|---|---|---|"
sed -n 's/^WORLD=//p' "$LOG" | while IFS='|' read -r id channel before server web result; do
  case "$result" in
    updated) result="✅ updated" ;;
    unchanged) result="➖ unchanged" ;;
    rolled-back) result="↩️ rolled back" ;;
    down) result="❌ does not answer, see the log" ;;
  esac
  echo "| $id | $channel | ${before:-–} | ${server:-–} | ${web:-–} | $result |"
done
