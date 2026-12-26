#!/usr/bin/env bash
# Run from the Mac after pushing main. The site is static files mounted read-only, so no build or restart is needed.
set -euo pipefail
ssh VPS 'set -e
cd /home/deploy/apps/theo
git fetch -q origin main
new=$(git rev-parse origin/main)
# First parents only: a merge signed on the Mac vouches for the upstream commits it brings in.
for commit in $(git rev-list --first-parent "HEAD..$new"); do
  git -c gpg.ssh.allowedSignersFile=/etc/vps-guard/allowed_signers verify-commit "$commit" >/dev/null 2>&1 \
    || { echo "${commit:0:7} is not signed by the Mac: nothing changed" >&2; exit 1; }
done
git merge --ff-only "$new"'
curl -s -o /dev/null -w 'https://theo.hapk.space/ -> %{http_code}\n' https://theo.hapk.space/
