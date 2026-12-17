#!/bin/sh
# Local HTTP fixtures only. No user credentials or live team writes.
set -eu
cd "$(dirname "$0")/.."
for suite in wording-options workspace-recovery field-editor home-page chapter-options arrangements; do
  echo "Editor browser check: $suite"
  node "workspace/tests/$suite.browser.cjs"
done
echo "All six Editor browser checks passed."
