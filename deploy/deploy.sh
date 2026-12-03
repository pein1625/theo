#!/usr/bin/env bash
# Run from the Mac after pushing main. The site is static files mounted read-only, so no build or restart is needed.
set -euo pipefail
ssh VPS 'cd /home/deploy/apps/theo && git pull --ff-only'
curl -s -o /dev/null -w 'https://theo.hapk.space/ -> %{http_code}\n' https://theo.hapk.space/
