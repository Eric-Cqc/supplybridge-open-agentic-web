# Competition conformance baseline (corrected)

## Binding specification

The competition rules bind projects to the Open Agentic Web specification **as of the start of the Submission Period**. The submission period began at 2026-11-12 04:00 UTC (2026-11-11 8:00 pm Pacific). The requested historical baseline is repository commit `e4a8727d5c6807233b8976f28494bbdac7bc1c6e` (abbreviated `e4a8727`), not the later `main` branch and not the 18 November MVP Profile 0.3 text. The commit is available at:

- https://github.com/cognizant-ai-labs/agentic-web/tree/e4a8727d5c6807233b8976f28494bbdac7bc1c6e
- Specification: https://github.com/cognizant-ai-labs/agentic-web/blob/e4a8727d5c6807233b8976f28494bbdac7bc1c6e/docs/worldwide_agentic_web_mvp_spec.md
- Official challenge rules: https://cognizant-agenticweb.devpost.com/rules

The connected GitHub source identifies `e4a8727` as `e4a8727d5c6807233b8976f28494bbdac7bc1c6e`, titled “Add agentify-website skill”. Comparing the supplied reference label `90d561d` against that commit reports 175 commits ahead. Therefore `vendor/official-reference/` remains a preserved copy of the user-supplied later reference archive; it is **not** represented as the historical rules baseline. The requirements assessment and this document use the e4a8727 specification snapshot.

## Model configuration is optional

The Devpost rules require a public agent network JSON, browser runtime, and interaction interface. The user-facing model/key configuration interface is explicitly **optional**. The rules do not require every visitor to provide an API key, nor do they require publisher-funded inference. This implementation offers BYOK configuration; a key is optional to load and inspect the site, but a real model inference request against its configured non-mock provider requires a valid visitor key unless the publisher separately supplies a funded router. Do not describe key entry as a Stage One eligibility condition.

## Conformance points used in this project

- Publish a public `agent-manifest.json` indexing the network(s).
- Publish a resolved, data-only HOCON/JSON network artifact.
- Run the network in browser JavaScript.
- Use a supported inference route; model names are hints and the runtime's active router takes precedence.
- Discover and load exact peer network URLs only after visitor approval.
- Apply browser same-origin/CORS and declared peer-origin policy; fail closed when a peer is unavailable or disallowed.
- Keep private context deny-by-default across site boundaries; do not put secrets in public network instructions or JSON.
- Keep real business writes separate, validate inputs and require confirmation; report uncertain outcomes accurately.

## Scope caveat

The MVP profile defines the minimum interoperable browser agent network. Cross-site site-action transport is an extension, not a minimum profile requirement. SupplyBridge publishes no site actions, so a manifest without an `actions` property is valid and the official runtime must treat it as “no site actions connected”, not as an unsupported action protocol.
