#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
node --test tests/*.test.mjs
python scripts/test_protocol.py
python -m py_compile scripts/serve.py scripts/test_protocol.py scripts/test_browser.py scripts/test_browser_runtime.py
python scripts/test_browser.py
python scripts/test_browser_runtime.py
SKILL="$ROOT/vendor/official-reference/skills/agentify-website"
for spec in "supplier_alpha northstar_supply" "supplier_beta meridian_supply" "quality verity_quality" "logistics routecraft_logistics" "buyer buyer_procurement"; do
  set -- $spec
  node "$SKILL/scripts/build_network.mjs" "sites/$1/$2.hocon" --manifest "sites/$1/agent-manifest.json" --check
done
