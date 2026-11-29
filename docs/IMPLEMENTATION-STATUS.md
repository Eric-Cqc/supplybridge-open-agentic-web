# Implementation status — 2026-11-28

## Current candidate

| Requirement | Status | Evidence / remaining limit |
|---|---|---|
| Buyer website | Implemented local candidate | `sites/buyer/` |
| Four independent peer websites | Implemented local demo sites | `sites/supplier_alpha/`, `supplier_beta/`, `quality/`, `logistics/`; fictional only |
| Official runtime | Integrated | Official runtime integrated into all five sites; vendored reference remains unchanged. Local copies have narrowly scoped no-cache manifest fetch and fail-closed protocol diagnostics patches; nested runtime licenses retained |
| Official network format | Generated | Five HOCON sources and official-builder-generated resolved JSON |
| Official manifest/discovery artifacts | Generated | `agent-manifest.json`, `agent-mcp.json`, `.well-known/*`, `links.json` |
| Official builder validation | PASS | Five `build_network.mjs --check` invocations pass; buyer has expected warnings about partner guidance template because peers expose no website link/read action |
| Official partner validation | PASS | `check_partner.mjs` fetched all four peer manifests, network definitions and links with HTTP 200 and verified caller origin |
| Cross-origin browser runtime | Partially verified | Server-side official partner check passes; actual browser runtime execution not verified due blocked Chromium loopback navigation |
| BYOK | Optional interface integrated, not live-tested | Site boots without a key; a real inference request on the configured non-mock route needs a visitor key or a publisher-funded router. No key entered and no inference request performed |
| Peer consent | Runtime integrated, not browser-tested | Official runtime consent card; actual click/decline behavior not tested in browser here |
| Procurement UI | Implemented deterministic simulation | Uses synthetic supplier, quality and freight fixtures |
| Quote expiry and category checks | Implemented and tested | Expired quote and mismatched capability category fail closed |
| Write confirmation | Implemented in prototype UI | Explicit confirmation required; confirm only writes localStorage receipt; no real write |
| MCP | Not implemented | No MCP server/facade |
| Site action bridge | Intentionally not implemented | No business writes or website actions shared to peers |
| Real supplier data/APIs | Not implemented | No supplier consent, accounts, ERP or API integrations |
| Public HTTPS deployment | Not done | Five loopback origins only |
| Submission | Not done | English draft and video script only; no screenshots, public URL or YouTube video |

## Test record

- Project Node tests: 25 passing (22 business/runtime tests plus 3 action-protocol regression tests) (constraint, revision, peer loader, quote expiry, category mismatch, offline and confirmation contract).
- Project protocol artifact tests: 6 passing.
- Official build/partner/server tests: 62 passing.
- Official browser runtime tests: 69 passing, 1 failed because Chromium exited during a browser-based key-panel test; failure is environment-related and is not counted as a pass.
- Official `check_partner.mjs`: all four local peer networks returned HTTP 200 for manifest, network JSON and links.
- Official network builder `--check`: all five pass; buyer retains expected partner-template warnings because the partner agents have no site read action or website link to share.
- Project procurement UI test: SKIPPED because environment blocks loopback navigation with `ERR_BLOCKED_BY_ADMINISTRATOR`. New official-runtime Chromium startup regression: added and attempted; also SKIPPED by the same environment restriction. It is not counted as a pass.

See `TEST-REPORT.md` for commands and details.

## Hard limitations

This is not a production procurement product and does not prove real commercial impact. The peer organizations are fictional; the data is synthetic. The official Agent chat and the deterministic fixture UI are separate paths. The chat can ask peer agents about their roles, but the peer networks have no live tools and cannot return verified quotes. The deterministic UI reads synthetic fixtures through a retained prototype loader. No live model call was made because no BYOK key was supplied. A key is optional for loading/inspection and is not an entry requirement under the competition rules.
