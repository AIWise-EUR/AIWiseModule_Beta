#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
deps="${AIWISE_TEST_DEPS:-$HOME/.cache/aiwise-test-deps}/node_modules"
export LINKEDOM_MODULE="${LINKEDOM_MODULE:-$deps/linkedom}"
export PGLITE_MODULE="${PGLITE_MODULE:-$deps/@electric-sql/pglite}"
deno_bin="${DENO:-deno}"
if ! command -v "$deno_bin" >/dev/null && [ -x "$HOME/.deno/bin/deno" ]; then
  deno_bin="$HOME/.deno/bin/deno"
fi
"$deno_bin" test --allow-env --allow-read=".,$(dirname "$LINKEDOM_MODULE")" \
  workspace/tests/editor-save.test.cjs workspace/tests/recovery-session.test.cjs \
  workspace/tests/draft-storage.test.cjs workspace/tests/draft-recovery.test.cjs
node supabase/tests/wording_options.cjs
# The hosted Linux runner includes a full PostgreSQL server for independent sessions.
if [ "${GITHUB_ACTIONS:-}" = true ]; then
  timeout 610 sh checks/run-editor-concurrency.sh
fi
