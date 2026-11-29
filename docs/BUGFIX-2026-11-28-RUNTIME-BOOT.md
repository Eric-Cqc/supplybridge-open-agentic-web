# Browser runtime boot regression — 2026-11-28

## Reported symptom

The buyer page rendered, but the official assistant showed `Agent runtime unavailable`. The browser stack reported `Unsupported action protocol` at `runtime/action-transport.js:15` during `Engine.loadTop`. A direct curl of the buyer's `agent-manifest.json` showed no `actions` field.

## Source-level diagnosis

At the supplied runtime's action transport, `loadActionModule` first returns when `manifest.actions` is absent. It throws `Unsupported action protocol` only when `manifest.actions` is present and `manifest.actions.version !== 1`. Therefore the reported stack and the curl response cannot describe the same parsed manifest object at the moment of failure. This is an observed logical inconsistency, not proof of a single root cause.

The old `run-local.sh` started five servers but did not check port occupancy or wait for/verify each child. If a previous process already owned a port, the new Node server could exit on `EADDRINUSE` while the shell continued. That is a concrete stale-server/version-mix risk consistent with the symptom. Browser cache, an old tab, or an unexpected redirect/manifest response are other possibilities; the report does not establish which occurred on the user's machine.

## Changes

1. `run-local.sh` now checks ports 8100–8104 before starting, reports the owning process, refuses to kill unknown processes, waits for each official server, and checks each served manifest's build ID. It stops only child processes it started.
2. All five local runtime copies fetch manifests with `cache: "no-store"` and `redirect: "error"`, validate the basic manifest shape, and return the response URL for diagnosis.
3. Action protocol errors remain fail-closed but now include the exact manifest URL, expected version, and observed version. A manifest with no `actions` field remains valid and means no site actions are connected.
4. All five manifests carry a project-specific build marker (permitted extra manifest metadata) so the launcher and browser test can distinguish old processes from this build.
5. The buyer status text explicitly distinguishes successful runtime boot without a key from actual model inference. A missing key does not prevent loading the site.
6. Added a real-Chromium startup regression that launches the official `serve_site.mjs` servers, verifies the build marker on all five manifests, opens the buyer in Chromium, and waits for official runtime-ready state without entering a key.

## Verification boundary

The 3 action protocol unit tests pass. The official builder/partner/server suite passes 62/62. The new Chromium regression was attempted in this environment but navigation to loopback is blocked with `ERR_BLOCKED_BY_ADMINISTRATOR`; it is therefore recorded as SKIPPED, not PASS. The user's original Chrome reproduction has not been repeated on their Mac. Do not claim the exact historical incident is conclusively reproduced or closed until `npm run test:browser-runtime` passes on that machine.

## Competition baseline correction

The competition review now uses e4a8727 (`e4a8727d5c6807233b8976f28494bbdac7bc1c6e`), not the supplied later reference archive's 90d561d label or the later 18 November 0.3 draft. The Devpost rules make the model/key configuration interface optional. The site can load without a key; real inference through the configured non-mock router needs a valid key unless a publisher-funded route is separately configured.
