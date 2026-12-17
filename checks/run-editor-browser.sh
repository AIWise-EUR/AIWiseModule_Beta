#!/bin/sh
# Local HTTP fixtures only. No user credentials or live team writes.
set -eu
cd "$(dirname "$0")/.."
failed=""
for suite in wording-options workspace-recovery field-editor home-page chapter-options arrangements; do
  echo "Editor browser check: $suite"
  node "workspace/tests/$suite.browser.cjs" || failed="$failed $suite"
done
if [ -n "$failed" ]; then
  echo "Failed Editor checks:$failed" >&2
  exit 1
fi
echo "All six Editor browser checks passed."
