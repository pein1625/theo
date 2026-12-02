#!/usr/bin/env bash
# Chạy từ máy Mac sau khi push main. Site là file tĩnh mount read-only nên không cần build hay restart.
set -euo pipefail
ssh VPS 'cd /home/deploy/apps/theo && git pull --ff-only'
curl -s -o /dev/null -w 'https://theo.hapk.space/ -> %{http_code}\n' https://theo.hapk.space/
