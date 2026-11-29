#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SKILL="$ROOT/vendor/official-reference/skills/agentify-website"
SITES_ROOT="${1:-$ROOT/sites}"
declare -a pids=()
declare -a ports=(8100 8101 8102 8103 8104)
cleanup(){
  local pid
  for pid in "${pids[@]:-}"; do kill "$pid" 2>/dev/null || true; done
  for pid in "${pids[@]:-}"; do wait "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT INT TERM

# Never silently attach to an old server. The old script ignored EADDRINUSE,
# which made source files and the browser-served manifests come from different builds.
# Probe all ports with Node (already required by the project), so this works on
# macOS and Linux without depending on lsof/netstat being installed.
if ! node -e 'const net=require("node:net"); const ports=[8100,8101,8102,8103,8104]; Promise.all(ports.map(port=>new Promise(resolve=>{const s=net.createServer(); s.once("error",e=>resolve({port,error:e.code})); s.listen(port,"127.0.0.1",()=>s.close(()=>resolve({port,error:null})));}))).then(rows=>{const busy=rows.filter(x=>x.error); if(busy.length){for(const x of busy) console.error(`ERROR: TCP port ${x.port} is occupied (${x.error}). Stop the existing listener and rerun; no process was killed.`); process.exitCode=2;}})' ; then
  exit 2
fi

start(){
  local site="$1" port="$2"
  node "$ROOT/scripts/serve_site_with_cors.mjs" "$SITES_ROOT/$site" --port "$port" >"${TMPDIR:-/tmp}/supplybridge-${site}-${port}.log" 2>&1 &
  local pid=$!; pids+=("$pid")
  for _ in $(seq 1 40); do
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "ERROR: $site server exited during startup; see ${TMPDIR:-/tmp}/supplybridge-${site}-${port}.log" >&2
      cat "${TMPDIR:-/tmp}/supplybridge-${site}-${port}.log" >&2 || true
      exit 2
    fi
    if curl --silent --fail "http://127.0.0.1:${port}/agent-manifest.json" -o /dev/null; then
      local got
      got="$(curl --silent --fail -H 'Cache-Control: no-cache' "http://127.0.0.1:${port}/agent-manifest.json")"
      if ! printf '%s' "$got" | grep -q 'sb-browser-runtime-fix-2026-11-28.1'; then
        echo "ERROR: $site on port $port is not serving this build manifest." >&2
        exit 2
      fi
      echo "READY $site http://127.0.0.1:${port}/ (pid $pid)"
      return
    fi
    sleep 0.25
  done
  echo "ERROR: $site did not become ready on port $port" >&2
  exit 2
}
start buyer 8100
start supplier_alpha 8101
start supplier_beta 8102
start quality 8103
start logistics 8104
printf "\nSupplyBridge buyer: http://127.0.0.1:8100/\n"
echo "All five origins are verified against build sb-browser-runtime-fix-2026-11-28.1."
echo "Press Ctrl+C to stop only the processes started by this script."
wait
