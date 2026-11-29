# Two-peer official runtime test — ready to execute, not yet run

## Prerequisites and observed state (2026-11-28)

- In the user's Chrome, the buyer page at `http://127.0.0.1:8100/` displayed **“API key required”** and **“In use: no key yet”**. There was no saved provider profile shown for this page. No key or credential value was read.
- The existing local Ollama service responded but advertised zero installed models. No model was downloaded or service/security configuration changed.
- The site declares an external router but does not declare a publisher-funded route. Its startup and static peer discovery do not constitute model inference.
- A key used by another application or deployment cannot be assumed available to this site's browser origin. Use an already-authorized provider/model route with appropriate rate/billing limits; the owner configures it directly in the page without sending the key in chat or committing it to project files.

## Minimal reproducible test

1. From this project folder run `./scripts/run-local.sh`. Confirm the script itself reports all five READY and the current build, then open `http://127.0.0.1:8100/` in the same Chrome profile that has an authorized provider connection. Do not paste any real personal, confidential or procurement information.
2. In **AI model settings**, the owner selects an existing authorized provider/model and, if required, completes its key/connection setup directly. Record provider and model names only, never the credential. The browser sends synthetic chat requests to the provider; provider use may incur normal account usage charges.
3. In the **official assistant** chat (not “Discover and request offers”), send: `This is a synthetic demo. Ask both Northstar and Meridian what their agent can do and whether either has live inventory.`
4. Observe and explicitly approve a consent card for each origin separately: `http://127.0.0.1:8101` and `http://127.0.0.1:8102`. Record which cards were actually shown and approved. A missing card or a model answering without a corresponding tool call is not a pass.
5. Open the assistant's **Developer** trace and record the actual tool names, origin for each call, response, failure or timeout and final answer, redacting any authentication information. Confirm each answer is about a *simulated* agent and does not assert a real stock, offer, order or payment. If either peer is not invoked, report that fact and the real failure; don't infer delegation from a visual agent list.
6. Repeat separately, denying one consent. Verify the denied peer is not fetched and the response indicates it did not answer; use browser network evidence with sensitive headers omitted to substantiate the claim. Record a failure if that proof is unavailable.
7. Stop the local servers with Ctrl+C. Keep a short dated evidence record with model/provider, build version, exact synthetic prompt, origin decisions, calls and outputs, without keys or private logs. A successful test establishes only that this configuration exercised simulated peers; it does not establish protocol certification, public availability, real supplier connectivity, product differentiation or victory against OpenRFQ.

## Current result

**NOT RUN.** No preconfigured model was available to the buyer page, and the local model registry was empty. Thus no actual model request, consent card or model-driven peer invocation has been observed in this test. This document is a procedure, not evidence of success.
