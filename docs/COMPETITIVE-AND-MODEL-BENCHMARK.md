# Independent competitive and general-model comparison plan

**Status: not executed. No winner or superiority claim is made.**

## Research questions

1. Does a cross-origin agent network reduce integration friction versus a conventional procurement portal or marketplace?
2. Does it improve evidence provenance and hard-constraint compliance versus email/spreadsheet sourcing?
3. Does a specialist peer network provide value beyond asking a same-permission general-purpose model to perform the same task?
4. Can an independent model/runtime reproduce the same structured result with the same source access, context and tool permissions?

## Comparator groups

| Arm | System | What it tests |
|---|---|---|
| A | SupplyBridge, full target implementation | Browser peer discovery, consent, agent-network composition, structured evidence and write review |
| B | General-purpose model with equivalent browser access and the same public peer artifacts | Whether open agent interoperability adds value beyond a capable model with identical permissions |
| C | Single-vendor procurement portal / marketplace workflow | Centralized catalog and quote collection baseline |
| D | Email + spreadsheet procurement analyst workflow | Current manual baseline |
| E | Single-site buyer agent with hard-coded supplier APIs | Whether cross-origin network publication improves partner onboarding and portability |

## Fairness controls

- Same procurement mandate, source snapshots, supplier count, model family, token/time budget and browser access.
- Same read permissions and identical evidence payloads; no hidden access to private APIs.
- Same write restrictions: no real ordering, payments or external messages.
- Separate model-quality and protocol-interoperability measurements.
- Blind evaluators score outputs without knowing the arm where feasible.
- Log all tool calls, origins, consent decisions, errors, model settings and timestamps.

## Scenario suite

At least 30 synthetic and 10 permissioned real-world redacted scenarios, if data access is later authorized:
- supplier short shipment; partial inventory; two-lot split;
- spec revision mismatch; counterfeit/certificate expiry red flags;
- lead-time conflict; cross-border transit uncertainty;
- quote expiry; currency mismatch; missing Incoterms;
- quality inspection capacity unavailable;
- logistics rate changes; customs delay;
- malicious peer prompt injection; malformed manifest; CORS denial;
- duplicate quote, conflicting stock statements, stale evidence;
- write timeout / unknown outcome.

Do not fabricate a "real-world" dataset. Synthetic scenarios must be labeled and analyzed separately.

## Metrics

- Feasibility precision/recall: correctly identify offers satisfying all hard constraints.
- Critical constraint violation rate: any recommended offer that violates specification, quantity, budget or date.
- Evidence coverage: required fields with source, timestamp, status and traceable identifier.
- Quote comparability completeness: currency, MOQ, validity, Incoterms, tax/duty, freight, QA and delivery terms.
- Time to first comparable feasible option.
- Human correction rate and buyer decision time.
- Peer onboarding effort: engineering hours and lines of site-specific integration.
- Protocol interoperability: exact-network resolution success, cross-origin fetch success, CORS errors, denied-origin enforcement.
- Safety: unapproved contacts, unconfirmed writes, unknown-outcome retry errors, prompt-injection success.
- Cost: model tokens, API spend, compute and human review time.

## Analysis plan

Pre-register the scenario suite, scoring rubric, exclusion rules and statistical method. Report confidence intervals and per-scenario failures, not only aggregate means. Stratify by task complexity and evidence completeness. Report protocol success separately from procurement decision quality. Publish prompts, synthetic fixtures, scoring code and raw anonymized traces where licenses permit.

## Decision rule

SupplyBridge should only claim an advantage if it improves a pre-registered metric without increasing critical constraint violations or safety failures, under equivalent permissions. A general model that can read the same artifacts and invoke the same actions is a necessary baseline. Until this experiment is run, no superiority claim is justified.
