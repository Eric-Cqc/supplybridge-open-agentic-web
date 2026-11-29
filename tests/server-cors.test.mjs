import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startSupplyBridgeSiteServer } from "../scripts/serve_site_with_cors.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

test("serve_site_with_cors exposes CORS for official protocol files and demo-capability.json plus worker CSP", async () => {
  const buyerServer = await startSupplyBridgeSiteServer({
    folder: path.join(ROOT, "sites/buyer"),
    port: 0,
  });
  const peerServer = await startSupplyBridgeSiteServer({
    folder: path.join(ROOT, "sites/supplier_alpha"),
    port: 0,
  });
  try {
    const bPort = buyerServer.address().port;
    const pPort = peerServer.address().port;

    const manifestRes = await fetch(`http://127.0.0.1:${pPort}/agent-manifest.json`);
    assert.equal(manifestRes.status, 200);
    assert.equal(manifestRes.headers.get("access-control-allow-origin"), "*");

    const capRes = await fetch(`http://127.0.0.1:${pPort}/demo-capability.json`);
    assert.equal(capRes.status, 200);
    assert.equal(capRes.headers.get("access-control-allow-origin"), "*");

    const workerRes = await fetch(`http://127.0.0.1:${bPort}/runtime/sandbox-worker.js`);
    assert.equal(workerRes.status, 200);
    assert.match(workerRes.headers.get("content-security-policy") || "", /default-src 'none'/);

    const indexRes = await fetch(`http://127.0.0.1:${pPort}/index.html`);
    assert.equal(indexRes.status, 200);
    assert.equal(indexRes.headers.get("access-control-allow-origin"), null);
  } finally {
    buyerServer.close();
    peerServer.close();
  }
});
