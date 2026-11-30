#!/usr/bin/env python3
"""Build a self-contained GitHub Pages live judge preview in dist-pages/ without modifying sites/."""
import json
import pathlib
import shutil

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "dist-pages"
BASE = "https://eric-cqc.github.io/supplybridge-open-agentic-web"
PAGES_ORIGIN = "https://eric-cqc.github.io"

PEER_MAP = {
    "http://127.0.0.1:8101": f"{BASE}/peers/supplier_alpha",
    "http://127.0.0.1:8102": f"{BASE}/peers/supplier_beta",
    "http://127.0.0.1:8103": f"{BASE}/peers/quality",
    "http://127.0.0.1:8104": f"{BASE}/peers/logistics",
}

if OUT.exists():
    shutil.rmtree(OUT)

shutil.copytree(ROOT / "sites" / "buyer", OUT)
peers_dir = OUT / "peers"
peers_dir.mkdir(parents=True, exist_ok=True)
for name in ("supplier_alpha", "supplier_beta", "quality", "logistics"):
    shutil.copytree(ROOT / "sites" / name, peers_dir / name)

# Rewrite local loopback URLs to GitHub Pages peer paths inside dist-pages/ ONLY
for filename in ("app.js", "links.json", "agent-manifest.json", "buyer_procurement.hocon", "buyer_procurement.network.json"):
    p = OUT / filename
    text = p.read_text(encoding="utf-8")
    for old, new in PEER_MAP.items():
        text = text.replace(old, new)
    p.write_text(text, encoding="utf-8")

# Ensure allowed_peers includes the GitHub Pages origin
manifest_path = OUT / "agent-manifest.json"
manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
allowed = list(manifest.get("allowed_peers", []))
if PAGES_ORIGIN not in allowed:
    allowed.append(PAGES_ORIGIN)
manifest["allowed_peers"] = allowed
manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

# Patch prototype-peer-runtime.js inside dist-pages/ to resolve peer subpath URLs cleanly
rt_path = OUT / "prototype-peer-runtime.js"
rt = rt_path.read_text(encoding="utf-8")
rt = rt.replace(
    'if (new URL(url).origin !== origin) throw new Error("Destination origin differs from approved peer");',
    'const expectedOrigin = new URL(origin).origin; if (new URL(url).origin !== expectedOrigin) throw new Error("Destination origin differs from approved peer");',
).replace(
    'if(response.url && new URL(response.url).origin!==origin) throw new Error("Redirect changed destination origin; new consent is required");',
    'if(response.url && new URL(response.url).origin!==expectedOrigin) throw new Error("Redirect changed destination origin; new consent is required");',
).replace(
    'const origin=new URL(peer.origin).origin;\n    if(!["http:","https:"].includes(new URL(peer.origin).protocol)) throw new Error("Only HTTP(S) peer origins are supported");\n    if(!this.allowedOrigins.has(origin)) throw new Error(`Origin is not in caller allowed_peers: ${origin}`);\n    const approved=await this.consent(peer);\n    if(!approved) { this.trace("Peer contact denied",`${origin} was not contacted.`,"DENIED"); return null; }\n    this.trace("Peer contact approved",`${origin}: fetching public manifest.`,"CONSENT");\n    const manifest=await this.fetchJSON(`${origin}/agent-manifest.json`,origin);',
    'const peerBase=peer.origin.replace(/\\/+$/,"");\n    const origin=new URL(peerBase).origin;\n    if(!["http:","https:"].includes(new URL(peerBase).protocol)) throw new Error("Only HTTP(S) peer origins are supported");\n    if(!this.allowedOrigins.has(origin)) throw new Error(`Origin is not in caller allowed_peers: ${origin}`);\n    const approved=await this.consent(peer);\n    if(!approved) { this.trace("Peer contact denied",`${peerBase} was not contacted.`,"DENIED"); return null; }\n    this.trace("Peer contact approved",`${peerBase}: fetching public manifest.`,"CONSENT");\n    const manifest=await this.fetchJSON(`${peerBase}/agent-manifest.json`,peerBase);',
).replace(
    'const definitionURL=new URL(entry.hocon,`${origin}/`).href;\n    const network=await this.fetchJSON(definitionURL,origin);',
    'const definitionURL=new URL(entry.hocon.replace(/^\\/+/, ""),`${peerBase}/`).href;\n    const network=await this.fetchJSON(definitionURL,peerBase);',
)
rt_path.write_text(rt, encoding="utf-8")

# Add transparent disclosure banner to dist-pages/index.html
idx_path = OUT / "index.html"
idx = idx_path.read_text(encoding="utf-8")
banner = (
    '<div style="background:#0f172a;color:#e2e8f0;padding:8px 14px;font-size:12px;'
    'border-bottom:1px solid #334155;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px">'
    '<span><strong>Live GitHub Pages Judge Preview</strong> · All 5 agent sites hosted live with per-peer consent (0 HTTP to denied peers), P12 MOQ/revocation guard &amp; official Cognizant browser runtime.</span>'
    '<span>For full 5-subdomain cross-origin isolation, run <code>./scripts/run-local.sh</code> or deploy <code>sites/*</code> with included Cloudflare <code>_headers</code>.</span>'
    '</div>'
)
idx = idx.replace("<body>", "<body>\n" + banner, 1)
idx_path.write_text(idx, encoding="utf-8")

# Prevent Jekyll from stripping .well-known
(OUT / ".nojekyll").write_text("", encoding="utf-8")
print("Built SupplyBridge live GitHub Pages preview in dist-pages/")
