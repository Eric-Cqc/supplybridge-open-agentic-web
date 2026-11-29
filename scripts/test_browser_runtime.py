#!/usr/bin/env python3
"""Real Chromium regression: official server + official browser runtime boot.
No model key is supplied and no LLM request is made. This verifies runtime startup,
manifest identity/consistency, and absence of the Unsupported action protocol failure.
"""
import asyncio, json, os, socket, subprocess, time
from pathlib import Path
from playwright.async_api import async_playwright
from test_browser import chromium_path
ROOT=Path(__file__).resolve().parents[1]
SKILL=ROOT/"vendor/official-reference/skills/agentify-website"
BUILD="sb-browser-runtime-fix-2026-11-28.1"
SITES=[("buyer",8100),("supplier_alpha",8101),("supplier_beta",8102),("quality",8103),("logistics",8104)]
def port_free(port):
    with socket.socket() as s:
        s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
        try: s.bind(("127.0.0.1",port)); return True
        except OSError: return False
async def main():
    if not all(port_free(p) for _,p in SITES):
        raise SystemExit("FAIL: one or more required ports 8100-8104 are occupied; stop existing servers before browser regression")
    procs=[]
    try:
        for name,port in SITES:
            log=open(f"/tmp/supplybridge-browser-{name}.log","w")
            p=subprocess.Popen(["node",str(SKILL/"scripts/serve_site.mjs"),str(ROOT/"sites"/name),"--port",str(port)],stdout=log,stderr=subprocess.STDOUT)
            procs.append((p,log))
        # Wait for all five official servers and assert the exact build they serve.
        import urllib.request
        for name,port in SITES:
            url=f"http://127.0.0.1:{port}/agent-manifest.json"
            for _ in range(80):
                if procs[SITES.index((name,port))][0].poll() is not None:
                    raise AssertionError(f"{name} server exited; see /tmp/supplybridge-browser-{name}.log")
                try:
                    with urllib.request.urlopen(url,timeout=1) as r: data=json.loads(r.read())
                    break
                except Exception: await asyncio.sleep(.15)
            else: raise AssertionError(f"{name} did not start")
            assert data.get("supplybridge_build",{}).get("id")==BUILD, (name,data.get("supplybridge_build"))
        async with async_playwright() as pw:
            browser=await pw.chromium.launch(headless=True,executable_path=chromium_path(),args=["--no-sandbox"])
            page=await browser.new_page()
            errors=[]; console_errors=[]; manifests=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("console",lambda m:console_errors.append(m.text) if m.type=="error" else None)
            page.on("response",lambda r: manifests.append(r.url) if r.url.endswith("/agent-manifest.json") else None)
            try:
                await page.goto("http://127.0.0.1:8100/",wait_until="networkidle",timeout=20000)
            except Exception as exc:
                if "ERR_BLOCKED_BY_ADMINISTRATOR" in str(exc):
                    print("SKIP Chromium browser boot: this execution environment blocks loopback navigation (ERR_BLOCKED_BY_ADMINISTRATOR). The same test is runnable on a normal local macOS/Chrome installation.")
                    await browser.close()
                    return
                raise
            await page.locator("#assistant-status").wait_for()
            await page.wait_for_function("document.querySelector('#assistant-status').textContent.includes('Official browser runtime ready')",timeout=15000)
            assert await page.locator("#assistant-status").get_attribute("data-runtime-error") is None
            assert await page.locator("#assistant").is_visible()
            manifest=await page.evaluate("fetch('/agent-manifest.json',{cache:'no-store'}).then(r=>r.json())")
            assert manifest["supplybridge_build"]["id"]==BUILD
            assert manifest['actions']['agentTools']==['read_demo_results']
            catalog=await page.evaluate("window.__nsweb.engine.actions.catalog({base:window.__nsweb.engine.top.base,network:window.__nsweb.engine.top.network.name})")
            assert len(catalog)==1 and catalog[0]['name']=='read_demo_results' and catalog[0]['effect']=='read', catalog
            assert any(u=="http://127.0.0.1:8100/agent-manifest.json" for u in manifests), manifests
            assert not any("Unsupported action protocol" in e for e in errors+console_errors), errors+console_errors
            assert not errors, errors
            print("PASS Chromium: official serve_site.mjs served all five version-stamped origins")
            print("PASS Chromium: buyer official browser runtime booted with no API key configured")
            print("PASS Chromium: manifest and runtime register the local read-only demo-results action")
            print("PASS Chromium: no Unsupported action protocol exception or page error")
            await browser.close()
    finally:
        for p,log in procs:
            p.terminate()
        for p,log in procs:
            try:p.wait(timeout=5)
            except subprocess.TimeoutExpired:p.kill();p.wait()
            log.close()
if __name__=="__main__": asyncio.run(main())
