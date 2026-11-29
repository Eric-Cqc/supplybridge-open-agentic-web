# Independent reproduction audit — 2026-11-28

This is the earlier pre-action test snapshot. The later local read-action milestone and its current test totals are in [LOCAL-ACTION-MILESTONE-20261128.md](LOCAL-ACTION-MILESTONE-20261128.md).

## What changed and why

The procurement browser regression previously started its local servers without first checking ports 8100–8104 or confirming the process stayed alive. If a port was already in use, the test could reach an older, unrelated service instead of this checkout. It also treated connection refusal as a browser-environment skip. The test now refuses occupied ports, confirms the child stays alive and each of the five manifests has the expected build marker before driving the page, and only reports an administrator-blocked navigation as a skip. The preflight does not kill any unrelated process. Startup is still subject to a port-probe race; the child-exit and build checks reduce, but cannot eliminate, the possibility of another process binding a port between checks.

The browser tests now detect installed Chrome on macOS or Chromium/Chrome on PATH, while still accepting `CHROMIUM`. The README now states the Python Playwright dependency and uses the vendor reference inside the package for manual startup. The former relative path accidentally resolved only when a separate sibling checkout happened to exist. A stale folder-map path was corrected.

The English submission draft no longer claims the locally modified runtime is an unchanged upstream copy, or that model-driven peer calls were verified. The competition checklist was corrected: peer-site interaction is optional according to the rules (but remains central to this project's own claim); the video length is a recommendation with judges not obliged to watch beyond two minutes, not a hard shorter-than-two-minute cutoff.

## Observed local results

- `npm run test:all`: 26 Node tests, 6 protocol artifact tests and 5 Python tests passed, including two new port-preflight tests.
- `uv run --offline --no-project --with playwright==1.56.0 python scripts/test_browser.py`: on macOS with installed Chrome, five local origins booted; the deterministic prototype loader requested four consents, rendered fictional evidence, and stored an explicitly confirmed local-only demo intent. This is **not** a live model or official-runtime peer call. A locally cached Python Playwright package and system Chrome were used.
- `uv run --offline --no-project --with playwright==1.56.0 python scripts/test_browser_runtime.py`: official runtime booted in Chromium with the expected manifest and no API key; no real inference was attempted.

## Rules and competition context

Checked [official challenge rules](https://cognizant-agenticweb.devpost.com/rules) and [official competition page](https://cognizant-agenticweb.devpost.com/) on 2026-11-28: submission ends 2027-01-11 08:00 Pacific (2027-01-12 00:00 China time). A public website, conforming network JSON, browser runtime and interaction interface, English materials or translations, public YouTube video and screenshots are needed. Actual conformance is stage one pass/fail; later evaluation has four equally weighted dimensions. Eligibility and ownership require entrant confirmation.

The publicly accessible [OpenRFQ Buyer Desk](https://lab-buyer.komalvardhan.com/) was previously observed displaying RFQ, suppliers, bids, purchase orders and receipts. Its workflows were not executed in that review. These observations do not establish the competitor's production scale or SupplyBridge's differentiation. No same-access, same-input benchmark or real buyer evaluation has been performed.

## Still missing

No public HTTPS deployment, no model-configured official cross-site browser run, no real supply/quality/logistics service, no real buyer, no actual order/payment, no final video and no verified contest entry. Do not present the deterministic UI test as successful official agent delegation. This is a reproducible local candidate, not a submission-ready entry.
