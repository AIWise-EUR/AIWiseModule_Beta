#!/bin/sh
# Local HTTP fixtures only. No user credentials or live team writes.
set -eu
cd "$(dirname "$0")/.."
node workspace/tests/practice-input.browser.cjs chromium
node workspace/tests/practice.browser.cjs
node workspace/tests/dashboard.browser.cjs
node workspace/tests/editor-structure.browser.cjs
node workspace/tests/editor-random.browser.cjs
failed=""
for suite in editor-targets wording-options workspace-recovery field-editor home-page chapter-options arrangements ai-dock-read; do
  echo "Editor browser check: $suite"
  node "workspace/tests/$suite.browser.cjs" || failed="$failed $suite"
done
if [ -n "$failed" ]; then
  echo "Failed Editor checks:$failed" >&2
  exit 1
fi
echo "All thirteen Editor browser checks passed."
