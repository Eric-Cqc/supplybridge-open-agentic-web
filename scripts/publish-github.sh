#!/usr/bin/env bash
set -euo pipefail
REPO_NAME="${1:-supplybridge-open-agentic-web}"
echo "Creating public GitHub repository Eric-Cqc/${REPO_NAME} and pushing main..."
gh repo create "Eric-Cqc/${REPO_NAME}" --public --source=. --remote=origin --push \
  --description "SupplyBridge: Five-origin Cognizant Open Agentic Web procurement recovery network with per-origin consent, signed-quote MOQ guards, and official Neuro-SAN browser runtime"
echo "Done! Next deploy the 5 independent HTTPS origins using scripts/build-site-config.py and Cloudflare Pages / Netlify / GitHub Pages."
