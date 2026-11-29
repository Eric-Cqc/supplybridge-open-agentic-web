# SupplyBridge Product Requirements Document

Version 0.1 · 28 November 2026 · Runnable prototype; all commercial data is simulated.

## Product thesis

SupplyBridge is an open agentic procurement recovery desk for manufacturing buyers. When a critical supplier fails, a buyer expresses a structured mandate—specification, quantity, unit-price ceiling, required date and destination. The buyer's browser can then compose separately published supplier, quality and logistics agent networks after explicit, per-origin user consent.

This is not a universal procurement chatbot and does not replace ERP. Its differentiated value is interoperable discovery across independently operated websites while preserving buyer control over peer contact, data disclosure and write approvals.

## Audience and trigger

Primary users are procurement managers, supply-chain recovery leads and material planners. The trigger is a missed shipment or quality disruption that threatens production within days. Existing workflows scatter supplier, inspection and freight facts across email, spreadsheets and portals, making offers difficult to compare.

## Core user journey

1. Enter component specification, required quantity, maximum unit price, due date and destination.
2. Review the exact peer origins and purpose.
3. Approve or deny each peer independently.
4. The browser fetches the peer's public manifest, resolves the exact network name and validates its JSON definition.
5. Display supplier offers alongside inventory claims, MOQ, lead time, quality evidence and freight options.
6. Evaluate hard constraints independently; never silently trade off specification, quantity, budget or date.
7. Prepare a purchase intent and review exact supplier, SKU, quantity, price, estimated landed total, date and evidence.
8. Require explicit confirmation. In this prototype, confirmation writes only a local simulation receipt. No real merchant or business system is contacted.

## Requirements and rules

- Supplier offers must expose specification/SKU, unit price, quantity available, MOQ, lead time, currency, validity and evidence provenance.
- Quality peers must expose scope, method, capacity, slot and traceable evidence.
- Logistics peers must expose lane, mode, transit, rate, assumptions and evidence.
- A quote passes only when every hard gate passes. Landed cost is quantity × unit price + freight in this prototype; taxes, duties, insurance and terms are excluded.
- If no offer passes, say so. Do not silently relax constraints.
- Any real order, stock reservation, contract, payment, freight booking or inspection booking must be a separately confirmed, site-owned write action. Unknown outcomes must not be blindly retried.

## MVP architecture

Five independent origins are included: buyer, two suppliers, quality and logistics. Each publishes a public `agent-manifest.json`, a resolved JSON network definition and `links.json`. The buyer network names peer network URLs explicitly. The browser runtime obtains consent before third-party fetches, uses credential-free CORS GETs, selects the exact named network and validates its front agent. Peer network instructions are treated as untrusted data and are never evaluated as code.

The current candidate now includes the official agentify-website browser runtime, official HOCON build outputs, BYOK settings and four independently published local peer networks. Official partner checks pass. Actual browser/model execution remains unverified in this environment; peer networks have no live business tools and all quote fixtures remain synthetic. It is not a public deployment or a claim of proven full conformance.

## Acceptance criteria

- Five independently served origins; public JSON artifacts at each.
- Exact peer URL references in the buyer network.
- Per-origin consent before any peer fetch; denied peers are not fetched.
- Exact network resolution with no fallback.
- Visible errors for invalid JSON, missing networks, HTTP/CORS failures and denials.
- Comparable offers and transparent hard-gate reasons.
- No complete recommendation if required quality/logistics evidence is missing.
- Cancelled write review creates no record; confirmed action creates only a local simulation receipt.
- No real purchase, reservation, payment, account creation or external contact.


## Constraint correctness patch (2026-11-28)

- Supplier fixtures now publish exact supported specification, destination coverage and synthetic evidence references for both claims.
- Quality fixtures publish supported specification(s), destination coverage, inspection capacity and synthetic evidence references.
- Logistics fixtures publish per-supplier routes with explicit destination, rate, transit and coverage evidence.
- The buyer uses conservative normalized exact matching for specification and destination. Missing, unknown or mismatched claims fail closed; no fuzzy inference or route extrapolation is performed.
- Quantity checks include available stock, supplier MOQ and quality capacity. Delivery includes supplier lead time, route transit and inspection slot.
- Every buyer input change invalidates rendered results and pending write confirmation. A revision/fingerprint guard discards late asynchronous responses and prevents stale intent confirmation.
- New Node tests cover the reported silicon-wafer/London counterexample, missing coverage, MOQ, inspection capacity, delivery, normal matching and async invalidation.
