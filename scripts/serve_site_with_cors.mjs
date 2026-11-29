#!/usr/bin/env node
/**
 * SupplyBridge static site server preserving every official Cognizant agentify-website header
 * (sandbox-worker CSP, no-store, no frame restrictions, path traversal rejection) while also
 * granting Access-Control-Allow-Origin: * to SupplyBridge's public read-only fixture
 * `/demo-capability.json` so cross-origin buyer discovery works cleanly in browsers.
 */
import http from "node:http";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";

const WORKER_CSP = "default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'none';";
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".hocon": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
};

function parseArgs(argv) {
  const opts = { folder: null, host: "127.0.0.1", port: 8080 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--host") opts.host = argv[++i];
    else if (a === "--port") opts.port = Number(argv[++i]);
    else if (!a.startsWith("-")) opts.folder = a;
  }
  if (!opts.folder) throw new Error("Usage: node serve_site_with_cors.mjs <folder> [--host 127.0.0.1] [--port 8100]");
  return opts;
}

async function computePublicPaths(rootDir) {
  const paths = new Set([
    "/agent-manifest.json",
    "/links.json",
    "/agent-mcp.json",
    "/demo-capability.json",
  ]);
  try {
    const manifest = JSON.parse(await readFile(path.join(rootDir, "agent-manifest.json"), "utf8"));
    for (const entry of Array.isArray(manifest.networks) ? manifest.networks : []) {
      const file = entry && typeof entry.hocon === "string" ? entry.hocon : "";
      if (file && !/^[a-z][a-z0-9+.-]*:/i.test(file)) {
        paths.add(`/${file.replace(/^(\.\/|\/)+/, "")}`);
      }
    }
    const protocol = String((manifest.linking || {}).protocol || "");
    const match = protocol.match(/^([a-z][a-z0-9-]*)-link\/v1$/);
    if (match) {
      paths.add(`/.well-known/${match[1]}.json`);
      paths.add(`/.well-known/${match[1]}-agent.json`);
    }
  } catch {
    // Fallback to base public paths if manifest missing
  }
  return paths;
}

export async function startSupplyBridgeSiteServer({ folder, host = "127.0.0.1", port = 8080 }) {
  const rootReal = await realpath(folder);
  const server = http.createServer(async (req, res) => {
    try {
      const parsed = new URL(req.url || "/", `http://${host}:${port}`);
      const urlPath = decodeURIComponent(parsed.pathname);
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Cache-Control": "no-store",
        });
        res.end();
        return;
      }
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { "Cache-Control": "no-store" });
        res.end("Method Not Allowed");
        return;
      }
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const candidate = path.resolve(rootReal, rel);
      let fileReal;
      try {
        fileReal = await realpath(candidate);
      } catch {
        res.writeHead(404, { "Cache-Control": "no-store" });
        res.end("Not Found");
        return;
      }
      if (fileReal !== rootReal && !fileReal.startsWith(rootReal + path.sep)) {
        res.writeHead(403, { "Cache-Control": "no-store" });
        res.end("Forbidden");
        return;
      }
      const st = await stat(fileReal);
      const target = st.isDirectory() ? path.join(fileReal, "index.html") : fileReal;
      const body = await readFile(target);
      const ext = path.extname(target).toLowerCase();
      const headers = {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Cache-Control": "no-store",
      };
      const publicPaths = await computePublicPaths(rootReal);
      if (publicPaths.has(urlPath)) {
        headers["Access-Control-Allow-Origin"] = "*";
      }
      if (urlPath === "/runtime/sandbox-worker.js") {
        headers["Content-Security-Policy"] = WORKER_CSP;
      }
      res.writeHead(200, headers);
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      res.writeHead(404, { "Cache-Control": "no-store" });
      res.end("Not Found");
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const opts = parseArgs(process.argv.slice(2));
  const server = await startSupplyBridgeSiteServer(opts);
  const addr = server.address();
  console.log(`Serving ${opts.folder} at http://${opts.host}:${addr.port}/`);
}
