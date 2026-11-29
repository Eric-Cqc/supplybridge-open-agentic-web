# Local-model protocol check — 2026-11-28

Scope: determine whether the official browser runtime can use an already-installed local Ollama model to exercise two simulated peer origins. No model downloads, credential reads, security changes, public deployment, or real merchant contact were authorized for this check.

Observed on this Mac:
- `ollama` is available at `/opt/homebrew/bin/ollama`.
- The existing Ollama server answered `GET http://127.0.0.1:11434/api/version` with version `0.32.1`.
- `GET /api/tags` returned `{ "models": [] }`; `ollama list` displayed only its column headings. `GET /api/ps` also returned `{ "models": [] }`.

Result: the running Ollama service has **no available models**, so no inference request or browser model configuration was attempted. There is no result to report for peer consent, model tool calls, or a two-origin model-driven exchange. The previous local partner-discovery checks do not establish those results. No model was downloaded and the service configuration was not changed. Presence of the executable or a reachable API is not evidence that any model is installed or capable of tool calling.

For a future authorized test, first make a suitable tool-calling model available through an approved existing runtime, verify model availability, and check whether browser requests from the buyer origin are allowed without weakening security settings. Then capture a fresh test showing the selected model, buyer request, each peer's consent decision, actual tool calls and responses, and failures. Treat this solely as protocol experimentation with synthetic peers; it cannot establish model quality, product differentiation from OpenRFQ, or real commercial execution.
