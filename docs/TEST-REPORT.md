# Reproducible test report — 2026-11-28

## Project-local tests

Commands: `./scripts/test-all.sh`; `npm run test:action-protocol`; `npm run test:browser-runtime`

- Node tests: **25 passed, 0 failed** (22 existing business/runtime tests + 3 action-protocol regression tests).
- Python protocol artifact tests: **6 passed, 0 failed**.
- Python syntax compilation: passed.
- Official builder `--check`: all five networks pass. Buyer emits two non-fatal partner-guidance warnings because its peers publish no page link/read action; no fake website action was added to silence them.
- Original procurement browser interaction test: **SKIPPED**, not passed. Chromium navigation to `http://127.0.0.1:8100/` is blocked by the execution environment with `ERR_BLOCKED_BY_ADMINISTRATOR`.
- New official-runtime browser startup regression: **SKIPPED**, not passed, for the same loopback restriction. On a normal local macOS/Chrome installation it starts the five official servers, verifies the build-stamped manifests, opens Chromium, and waits for the official runtime-ready status without supplying a model key.
- Action protocol unit tests: **3 passed**: no `actions` field is valid; malformed action protocol fails closed with URL/version details; protocol version 2 is rejected.

The 22 Node tests include normal evidence-matched sourcing, specification mismatch, destination mismatch, missing evidence, MOQ, inspection capacity, delivery-window failure, quote expiry, peer category mismatch, input invalidation, late async response invalidation, fresh mandate, peer consent, denial, allowlist, exact network resolution, malformed/duplicate agents, redirect origin check, offline peer failure and local-only confirmation contract.

The unconfirmed-write test is a source-level contract test: it verifies that the only `localStorage.setItem` receipt write is in the explicit `confirmWrite` click handler and that the cancellation handler is present. It is not a browser interaction test; do not overstate it.

## Official upstream tests

The official source is vendored under `vendor/official-reference/`.

- `node --test vendor/official-reference/tests/skills/agentify-website/scripts/build_network.test.mjs vendor/official-reference/tests/skills/agentify-website/scripts/check_partner.test.mjs vendor/official-reference/tests/skills/agentify-website/scripts/serve_site.test.mjs`: **62 passed, 0 failed**.
- `node --test vendor/official-reference/tests/skills/agentify-website/runtime/*.test.mjs`: **69 passed, 1 failed across 70 tests**. Test 53, “an unknown key saved in the panel never reaches the publisher-funded router”, failed because Chromium exited with code 1 while launching the test browser (`ChromeLauncher.start`). The failure is recorded, not counted as a pass.

## Official multi-origin partner checks

Five local servers were started with the official `serve_site.mjs`. From buyer origin `http://127.0.0.1:8100`, official `check_partner.mjs` successfully checked all four peers:

| Peer network | Manifest | Network JSON | links.json | Result |
|---|---:|---:|---:|---|
| `northstar_supply` | HTTP 200 | HTTP 200 | HTTP 200 | PASS |
| `meridian_supply` | HTTP 200 | HTTP 200 | HTTP 200 | PASS |
| `verity_quality` | HTTP 200 | HTTP 200 | HTTP 200 | PASS |
| `routecraft_logistics` | HTTP 200 | HTTP 200 | HTTP 200 | PASS |

This verifies public artifact discovery/fetch and CORS from the official partner-check script. It does **not** prove browser UI consent clicks, live model inference, or successful LLM-driven delegation.

## Reproduction

From the project root, Node.js 22+:

```sh
./scripts/test-all.sh
npm run test:official-runtime
npm run test:official-build
```

To repeat the official partner check, run the five local origins with `./scripts/run-local.sh` and in another terminal:

```sh
node vendor/official-reference/skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8101/northstar_supply --origin http://127.0.0.1:8100
node vendor/official-reference/skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8102/meridian_supply --origin http://127.0.0.1:8100
node vendor/official-reference/skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8103/verity_quality --origin http://127.0.0.1:8100
node vendor/official-reference/skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8104/routecraft_logistics --origin http://127.0.0.1:8100
```

## Not tested / not claimed

- Real model-provider inference or API billing.
- BYOK key flow in a real browser, including local cookie behavior. The model/key settings interface is optional under the competition rules; no key is required to load the website.
- Actual consent UI approve/decline interactions in a real browser.
- Browser runtime cross-site Agent-to-Agent tool invocation from this SupplyBridge build.
- Real supplier, quality inspector, freight carrier, ERP, MCP, inventory reservation, order or payment integration.
- Production HTTPS, public availability, judge access, security review or Devpost submission.
