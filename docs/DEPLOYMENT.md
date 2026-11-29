# Reproducible local run and deployment notes

## Requirements

- Node.js 22 or newer
- Python 3.10+ for project-local tests
- Chromium for optional browser tests
- For live inference, an authorized provider connection. The local DeepSeek route below keeps its key out of the browser.

## Local multi-origin run

Run `./scripts/run-local.sh` from the project root. It starts five independent local origins:

- Buyer: `http://127.0.0.1:8100/`
- Northstar: `http://127.0.0.1:8101/`
- Meridian: `http://127.0.0.1:8102/`
- Verity: `http://127.0.0.1:8103/`
- RouteCraft: `http://127.0.0.1:8104/`

Open the buyer URL. The official agent chat can load without a key; actual inference against the configured non-mock provider requires a visitor-configured key unless a publisher-funded router is configured. BYOK setup is optional for site access and Stage One eligibility. The deterministic sourcing desk runs without a key and uses synthetic fixtures only. The launcher refuses to reuse an occupied port and prints the listening process rather than silently attaching to an old server. Stop the processes with Ctrl+C in the launch terminal.

## Live DeepSeek on this computer

1. From the project directory, run `python3 scripts/run_deepseek_local.py` in your own Terminal window. Enter the existing DeepSeek API key at the hidden prompt and press Return. The launcher creates a temporary copy of the sites.
2. Wait until all five sites report `READY`. Open `http://127.0.0.1:8100/`. The chat should show **The site provides model access**. The browser sends its synthetic demonstration messages to a loopback router that keeps the key in memory and streams from the fixed DeepSeek API endpoint.
3. Send `Ask Northstar and Meridian about their public roles in this synthetic demonstration.` Approve the two synthetic peers and check that each response names its source. In a fresh private window, repeat the prompt, approve Northstar and decline Meridian. Confirm that the response distinguishes the refusal. Leave private purchase and personal information out of this test.
4. Use Ctrl+C to stop the session. The default allowance is 16 potentially billable API requests, with at most 768 output tokens each. Multi-agent calls use several requests within one chat turn. Pass `--requests N` with `N` from 1 to 40 to change the allowance.

This development router binds to loopback and accepts browser requests only from the local buyer origin. The origin check does not authenticate programs already running on this computer. The endpoint uses the DeepSeek Flash tool-calling model with thinking disabled and strips upstream error bodies. [DeepSeek API](https://api-docs.deepseek.com/) · [Tool calls and thinking mode](https://api-docs.deepseek.com/guides/thinking_mode/)

## Rebuild and verify official artifacts

The exact official reference skill is vendored at `vendor/official-reference/skills/agentify-website/`. From the project root:

```sh
for spec in "supplier_alpha northstar_supply" "supplier_beta meridian_supply" "quality verity_quality" "logistics routecraft_logistics" "buyer buyer_procurement"; do
  set -- $spec
  node vendor/official-reference/skills/agentify-website/scripts/build_network.mjs "sites/$1/$2.hocon" --manifest "sites/$1/agent-manifest.json" --check
done
```

Run `./scripts/test-all.sh` for project-local tests. Run `npm run test:official-runtime` and `npm run test:official-build` for the selected upstream suites.

## Public deployment is NOT done

Before a real public candidate exists, deploy five separate HTTPS origins (or approved subdomains), update the four peer URLs in `sites/buyer/buyer_procurement.hocon`, `agent-manifest.json`, and any prototype fixture loader configuration, then rebuild. The official builder intentionally flags loopback URLs as local-only notes. Configure CORS on public protocol artifacts for the actual caller origins. Do not expose the local development server to the public internet.

Do not deploy fictional peers as if they were real businesses. Replace them only with organizations that explicitly authorize publication and provide the corresponding data/API terms. Keep private supplier prices, customer-specific inventory and credentials out of public JSON.

If you already operate an authorized HTTPS API router that accepts the official runtime's streaming chat tool calls, generate deployment files with `scripts/build-site-config.py --output /path/to/new-directory --judge-router https://judge.example/v1 --judge-model provider/model` and your four peer origins. The builder stores the public base URL and model name in the generated site, then the browser sends requests without a visitor key. Budget, rate limits, reviewer access, and provider credentials belong to that deployed service. The supplied loopback router is for local testing.

## BYOK and privacy

BYOK/model-key configuration is an optional user interface under the competition rules, not a prerequisite to load or inspect the site. A valid key is needed only when making a real inference request through the configured non-mock provider, unless a publisher-funded router is configured.

The official runtime sends visitor messages to the provider selected in its settings. A visitor key is used by the caller runtime, not passed to peer sites. On localhost, the official runtime documents a cookie-sharing caveat across local sites; use a low-spend key for testing, then delete the setup and close the tab. Never commit keys.
