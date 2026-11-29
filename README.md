# SupplyBridge — Open Agentic Procurement Network

**Status:** runnable prototype / simulated commercial environment / protocol subset only.

SupplyBridge demonstrates a manufacturing buyer responding to a supplier interruption by contacting four independently served peer origins: two supplier sites, a quality-inspection site and a logistics site. The buyer browser obtains per-origin consent, fetches each peer's public `agent-manifest.json`, resolves the exact named network, validates the declarative JSON and displays structured simulated quote/evidence data. A local demo purchase intent requires a second explicit confirmation and is stored only in browser `localStorage`.

> Every merchant, offer, stock quantity, certificate, evidence identifier, price, freight lane, service capacity and intent is synthetic. There are no real merchants, no real stock checks, no external order APIs, no payment, no reservations and no supplier contact.

## Quick start

Requirements: Node.js 22+ and Python 3.10+ to run the deterministic demonstration. Browser regressions additionally need the Python `playwright` package and a local Chromium or Chrome executable. No API key is needed for the deterministic demonstration.

```bash
./scripts/run-local.sh
```

Open `http://127.0.0.1:8100/`. The other independent peer sites run on ports 8101–8104. Click **Discover and request offers**, then approve each of the four origin prompts. Denying a peer leaves its evidence unavailable; missing quality or logistics evidence prevents a recommendation. To stop, Ctrl+C in the server terminal.

## Tests

```bash
python scripts/test_protocol.py
node --test tests/runtime.test.mjs
node --test tests/constraint-engine.test.mjs
python scripts/test_browser.py
```

The Chromium startup regression is `npm run test:browser-runtime`; the procurement UI regression is `python scripts/test_browser.py`. Both report an explicit SKIP (not PASS) if the environment blocks loopback navigation. Set `CHROMIUM=/path/to/chromium` if Chromium is installed elsewhere.

## What is implemented

- Five independent local web origins: buyer plus four fictional peer sites.
- Official `agentify-website` browser runtime integrated into each site from the supplied reference bundle. Local copies contain a narrow no-cache manifest fetch and fail-closed protocol diagnostics patch; the vendored upstream source remains unchanged.
- Five HOCON network sources and official-builder-generated resolved JSON/manifests/discovery files.
- Buyer network references four local peer URLs. The official partner checker fetched their manifests and network definitions in local tests; that does not establish browser-based delegation.
- Official model settings are optional. The site loads without a key. Live inference uses an authorized provider through visitor configuration or a publisher-funded route. Local Chrome runs used a project-hosted loopback connection to DeepSeek Flash for the two fictional supplier agents.
- Deterministic sourcing UI retained separately with synthetic evidence fixtures, hard-constraint gates, quote expiry and explicit local-only confirmation.

## Important boundary

Evidence currently covers local operation. In Chrome, DeepSeek Flash selected both fictional supplier tools in two approval scenarios. The approved supplier's network ran, and the declined supplier received zero requests in each scenario. An early response mislabeled a refusal in its closing recommendation. Updated agent instructions passed one real-model rerun of that scenario. The mirrored refusal has no rerun on the updated instructions. A separate five-origin loopback HTTPS run used scripted inference to verify CORS, consent and execution of the two supplier networks. [Review evidence and scope](docs/EVIDENCE-SCOPE-20261129.md)

The official peer agents describe their fictional roles and limitations. The separate sourcing desk uses a prototype peer loader and synthetic fixtures, including the local purchase-intent receipt. It has no commercial authority. Public deployment, judge access, Stage One conformance and commercial integrations await validation.

## Folder map

- `sites/buyer/` — buyer UI, manifest, links and buyer network JSON
- `sites/supplier_alpha/`, `supplier_beta/`, `quality/`, `logistics/` — separate peer origins
- `sites/buyer/prototype-peer-runtime.js` — this project's small browser peer loader/validator
- `scripts/` — local multi-origin server and automated checks
- `docs/` — Chinese/English PRD, benchmark plan, Devpost draft, demo script, protocol and source notes
- `logs/` — captured local test output and environment limitations

## Safety and privacy

The public network JSON is inspectable and is not a place for secrets. No LLM key is bundled. BYOK is optional and is stored in browser-side provider setup when the visitor chooses it. Public peer data is fetched only after approval, with `credentials: omit`. Peer prompts are untrusted data. No peer-supplied code is loaded. Browser-local storage is used only for a demo receipt. No account creation, external communication, payment or Devpost submission was performed. No provider key is bundled. If a visitor chooses BYOK, the official runtime keeps that setup in browser storage and sends the key only to the selected provider; never commit it or enter it into public files.


## Constraint correctness patch (2026-11-28)

- Supplier fixtures now publish exact supported specification, destination coverage and synthetic evidence references for both claims.
- Quality fixtures publish supported specification(s), destination coverage, inspection capacity and synthetic evidence references.
- Logistics fixtures publish per-supplier routes with explicit destination, rate, transit and coverage evidence.
- The buyer uses conservative normalized exact matching for specification and destination. Missing, unknown or mismatched claims fail closed; no fuzzy inference or route extrapolation is performed.
- Quantity checks include available stock, supplier MOQ and quality capacity. Delivery includes supplier lead time, route transit and inspection slot.
- Every buyer input change invalidates rendered results and pending write confirmation. A revision/fingerprint guard discards late asynchronous responses and prevents stale intent confirmation.
- New Node tests cover the reported silicon-wafer/London counterexample, missing coverage, MOQ, inspection capacity, delivery, normal matching and async invalidation.


## Official Open Agentic Web runtime integration (2026-11-28)

The buyer and four peer sites include the official runtime with the narrow patches described above, HOCON source files, builder-generated `.network.json`, manifest discovery artifacts, and a browser assistant mount. The buyer's official network is configured with four peer URLs. The November 29 Chrome evidence covers consent and model-driven execution for Northstar and Meridian. Verity and RouteCraft were checked for runtime startup and protocol file loading in the loopback HTTPS run. The peer agents disclose that they have no live ERP, inspection, carrier or transaction integration.

The original deterministic sourcing desk remains available. Its older custom peer loader is retained as `sites/buyer/prototype-peer-runtime.js` and is used only by the synthetic fixture workflow; it is not represented as the official runtime. The workflow reads synthetic `demo-capability.json` fixtures. A local-only, read-only `website_read_demo_results` action returns a limited typed summary from current in-memory results after visitor-approved discovery. It checks the current form fingerprint without returning the form values, does not return peer-provided free text, and cannot start discovery. Changed inputs, missing evidence, expired quotations or an unverified state return not-ready. No real quote or purchase is possible. The action was exercised by the official runtime with a **scripted model**, not a real provider.

### Run locally

Use Node.js 22+. From this folder, start each site in a separate terminal (or use `scripts/run-local.sh`):

```sh
node vendor/official-reference/skills/agentify-website/scripts/serve_site.mjs sites/supplier_alpha --port 8101
node vendor/official-reference/skills/agentify-website/scripts/serve_site.mjs sites/supplier_beta --port 8102
node vendor/official-reference/skills/agentify-website/scripts/serve_site.mjs sites/quality --port 8103
node vendor/official-reference/skills/agentify-website/scripts/serve_site.mjs sites/logistics --port 8104
node vendor/official-reference/skills/agentify-website/scripts/serve_site.mjs sites/buyer --port 8100
```

Open `http://127.0.0.1:8100/`. The assistant runtime loads without a key. To perform a real model inference request, configure a supported provider and key in the runtime settings, unless a publisher-funded route has been configured. Never paste a key into project files or chat. The runtime uses the browser-side provider flow. No key is bundled. Localhost BYOK key storage has the local-site cookie caveat documented by the official runtime.

Rebuild/check each HOCON network with the official `build_network.mjs`; use the official `check_partner.mjs` against the peer network URLs. Local loopback URLs are for testing only.

### Generate a separate static configuration

To prepare files for four distinct HTTPS peer origins without modifying the local sources, choose a new output path outside this project:

```sh
python3 scripts/build-site-config.py --output /tmp/supplybridge-sites \
  --supplier-alpha https://alpha.example.com --supplier-beta https://beta.example.com \
  --quality https://quality.example.com --logistics https://logistics.example.com
```

Replace these example origins with domains actually under your control. The generator copies all five sites under the output's `sites/` directory and updates the buyer UI, manifest, links, HOCON and resolved network together. It rejects an existing output directory, duplicate peer origins, credentials, paths and non-HTTPS remote origins. Omit peer options to retain the current local defaults. This only generates files; it does not deploy them, configure CORS, verify HTTPS hosting, run the official builder or prove that the public browser/model flow works. Before release, configure CORS for the buyer origin on all peer hosts, run the official builder and partner checks on the generated artifacts, then independently test all five sites and browser execution from outside the host machine.

## Reproducibility and evidence

- `vendor/official-reference/` — supplied upstream source snapshot and official agentify website skill.
- `scripts/run-local.sh` — starts the five local origins using the official server.
- `scripts/test-all.sh` — project tests plus five official network build checks.
- `docs/REQUIREMENTS-CHECKLIST.md` — official competition readiness and eligibility checklist.
- `docs/TEST-REPORT.md` — exact test results, failures and unverified items.
- `docs/COMPETITION-BASELINE.md` — historical e4a8727 competition spec baseline and optional BYOK clarification.
- `docs/BUGFIX-2026-11-28-RUNTIME-BOOT.md` — reported action-protocol mismatch diagnosis, changes and remaining verification.
- `docs/DEVPOST-DRAFT.md` and `docs/DEMO-SCRIPT-2MIN.md` — English materials, not submitted.

## System Architecture

![System Architecture](docs/architecture-diagram.png)
