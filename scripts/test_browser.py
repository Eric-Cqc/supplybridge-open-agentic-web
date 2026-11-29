import asyncio, subprocess, sys, time, os, socket, json, urllib.request, shutil
from datetime import datetime, timezone
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
PORTS=(8100,8101,8102,8103,8104)
BUILD='sb-browser-runtime-fix-2026-11-28.1'

def check_ports():
    for port in PORTS:
        with socket.socket() as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try: sock.bind(('127.0.0.1',port))
            except OSError as exc:
                raise RuntimeError(f'port {port} is occupied; stop the existing listener before running this test') from exc

def chromium_path():
    if os.environ.get('CHROMIUM'): return os.environ['CHROMIUM']
    for path in ('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', shutil.which('chromium'), shutil.which('chromium-browser'), shutil.which('google-chrome')):
        if path and os.path.isfile(path): return path
    raise RuntimeError('Chromium/Chrome not found; set CHROMIUM to the browser executable')

async def main():
    # Refuse existing listeners instead of accidentally validating an unrelated build.
    check_ports()
    from playwright.async_api import async_playwright
    server=subprocess.Popen([sys.executable,str(ROOT/"scripts/serve.py")],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for port in PORTS:
            for _ in range(60):
                if server.poll() is not None: raise RuntimeError('local server exited before startup completed')
                try:
                    with urllib.request.urlopen(f'http://127.0.0.1:{port}/agent-manifest.json', timeout=1) as response:
                        manifest=json.load(response)
                    if manifest.get('supplybridge_build',{}).get('id') != BUILD:
                        raise RuntimeError(f'port {port} is not serving the expected build')
                    break
                except (OSError, urllib.error.URLError): await asyncio.sleep(.1)
            else: raise RuntimeError(f'port {port} did not become ready')
        async with async_playwright() as p:
            browser=await p.chromium.launch(headless=True,executable_path=chromium_path(),args=["--no-sandbox"])
            page=await browser.new_page()
            await page.clock.install(time=datetime(2026,11,28,8,0,tzinfo=timezone.utc))
            async def fixture_canary(route):
                response=await route.fetch()
                data=await response.json()
                data['scope']='SYNTHETIC_SENSITIVE_CANARY_12345'
                await route.fulfill(response=response,json=data)
            await page.route('http://127.0.0.1:8103/demo-capability.json',fixture_canary)
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            try:
                await page.goto("http://127.0.0.1:8100/",wait_until="networkidle",timeout=10000)
            except Exception as exc:
                message=str(exc)
                if "ERR_BLOCKED_BY_ADMINISTRATOR" in message:
                    print(f"SKIP browser interaction: environment blocks local loopback browser navigation ({message.splitlines()[0]})")
                    await browser.close()
                    return
                raise
            assert await page.title()=="SupplyBridge — Procurement Recovery"
            await page.wait_for_function("window.__nsweb?.engine?.actions?.catalog({base:window.__nsweb.engine.top.base,network:window.__nsweb.engine.top.network.name}).some(x=>x.name==='read_demo_results')",timeout=15000)
            async def read_action():
                return await page.evaluate("""async () => {
                  const e=window.__nsweb.engine, scope={base:e.top.base,network:e.top.network.name};
                  const action=e.actions.catalog(scope).find(x=>x.name==='read_demo_results');
                  const plan=e.actions.prepare({kind:'action',action:action.ref,arguments:{}});
                  return (await e.actions.execute(plan,async()=>true,'browser-read'))[0];
                }""")
            before=await read_action()
            assert before['status']=='succeeded' and before['result']['ready'] is False, before
            await page.locator("#sourceBtn").click()
            for _ in range(4):
                await page.locator("#consentModal:not([hidden])").wait_for(timeout=5000)
                await page.locator("#allowBtn").click()
            await page.locator("#results:not([hidden])").wait_for(timeout=8000)
            rows=await page.locator("#offerRows tr").count()
            assert rows==2, f"expected 2 offers, got {rows}"
            assert await page.locator("#qualityCard").inner_text()
            assert await page.locator("#logisticsCard").inner_text()
            assert "SIMULATED" in await page.locator("#offerRows").inner_text()
            # Hard-constraint math: Meridian has insufficient stock for qty 1200; Northstar passes all.
            assert "ALL GATES PASS" in await page.locator("#offerRows").inner_text()
            before_html=await page.locator('#results').inner_html()
            visible=await read_action()
            assert visible['status']=='succeeded' and visible['result']['ready'] and visible['result']['simulation'], visible
            assert len(visible['result']['offers'])==2 and visible['result']['offers'][0]['peer']=='Northstar Components', visible
            assert await page.locator('#results').inner_html()==before_html, 'read action modified visible results'
            # Untrusted DOM text is never returned, even if a peer card contains it.
            assert 'SYNTHETIC_SENSITIVE_CANARY_12345' in await page.locator('#qualityCard').inner_text()
            canary=await read_action()
            assert 'SYNTHETIC_SENSITIVE_CANARY_12345' not in json.dumps(canary), canary
            # Programmatic edits may omit input/change events: fingerprint still detects them.
            await page.locator('#destination').evaluate("e=>e.value='London, UK'")
            mismatch=await read_action()
            assert mismatch['result']['ready'] is False and 'offers' not in mismatch['result'], mismatch
            await page.locator('#prepareBtn').click()
            assert await page.locator('#results[hidden]').count()==1
            assert await page.locator('#writeModal[hidden]').count()==1
            await page.locator('#destination').fill('Detroit, MI, USA')
            await page.locator('#sourceBtn').click()
            for _ in range(4):
                await page.locator('#consentModal:not([hidden])').wait_for(timeout=5000)
                await page.locator('#allowBtn').click()
            await page.locator('#results:not([hidden])').wait_for(timeout=8000)
            await page.locator("#prepareBtn").click()
            assert await page.locator("#writeModal:not([hidden])").count()==1
            # Changing a mandate input invalidates visible evidence and pending intent immediately.
            await page.locator("#destination").fill("London, UK")
            assert await page.locator("#writeModal[hidden]").count()==1
            assert await page.locator("#results[hidden]").count()==1
            invalidated=await read_action()
            assert invalidated['result']['ready'] is False and 'offers' not in invalidated['result'], invalidated
            assert await page.locator("#prepareBtn").is_disabled()
            stored=await page.evaluate("JSON.parse(localStorage.getItem('supplybridge-demo-intents')||'[]')")
            assert len(stored)==0
            # Re-discover for the revised destination; the Detroit-only fixture must not pass.
            await page.locator("#sourceBtn").click()
            for _ in range(4):
                await page.locator("#consentModal:not([hidden])").wait_for(timeout=5000)
                await page.locator("#allowBtn").click()
            await page.locator("#results:not([hidden])").wait_for(timeout=8000)
            assert "ALL GATES PASS" not in await page.locator("#offerRows").inner_text()
            assert await page.locator("#prepareBtn").is_disabled()
            # Restore exact supported mandate and demonstrate a valid, explicitly confirmed local intent.
            await page.locator("#destination").fill("Detroit, MI, USA")
            await page.locator("#sourceBtn").click()
            for _ in range(4):
                await page.locator("#consentModal:not([hidden])").wait_for(timeout=5000)
                await page.locator("#allowBtn").click()
            await page.locator("#results:not([hidden])").wait_for(timeout=8000)
            await page.locator("#prepareBtn").click()
            assert await page.locator("#writeModal:not([hidden])").count()==1
            await page.locator("#cancelWrite").click()
            assert await page.locator("#writeModal[hidden]").count()==1
            stored=await page.evaluate("JSON.parse(localStorage.getItem('supplybridge-demo-intents')||'[]')")
            assert len(stored)==0
            await page.locator("#prepareBtn").click()
            await page.locator("#confirmWrite").click()
            stored=await page.evaluate("JSON.parse(localStorage.getItem('supplybridge-demo-intents')||'[]')")
            assert len(stored)==1 and stored[0]["status"]=="LOCAL_SIMULATION_ONLY"
            # A valid preview becomes stale while its confirmation is open.
            await page.locator('#prepareBtn').click()
            await page.locator('#writeModal:not([hidden])').wait_for()
            await page.clock.set_fixed_time(datetime(2027,2,2,0,0,tzinfo=timezone.utc))
            expired=await read_action()
            assert expired['result']['ready'] is False and 'offers' not in expired['result'], expired
            await page.locator('#confirmWrite').click()
            stored=await page.evaluate("JSON.parse(localStorage.getItem('supplybridge-demo-intents')||'[]')")
            assert len(stored)==1, 'expired evidence created an extra local demo intent'
            assert await page.locator('#results[hidden]').count()==1
            # A separate page demonstrates expiry without another user action.
            timer_page=await browser.new_page()
            await timer_page.clock.install(time=datetime(2026,11,28,8,0,tzinfo=timezone.utc))
            await timer_page.goto('http://127.0.0.1:8100/',wait_until='networkidle')
            await timer_page.locator('#sourceBtn').click()
            for _ in range(4):
                await timer_page.locator('#consentModal:not([hidden])').wait_for(timeout=5000)
                await timer_page.locator('#allowBtn').click()
            await timer_page.locator('#results:not([hidden])').wait_for(timeout=8000)
            # Long browser timeouts are capped at ~24.8 days; advance in stages
            # so each rescheduled expiry check is actually fired by the clock.
            for _ in range(4): await timer_page.clock.fast_forward(20*24*60*60*1000)
            assert await timer_page.locator('#results[hidden]').count()==1, 'expired results remained visible'
            await timer_page.close()
            # A judging-period visit gets a relative delivery date and live demo fixtures.
            judge_page=await browser.new_page()
            await judge_page.clock.install(time=datetime(2027,1,17,8,0,tzinfo=timezone.utc))
            await judge_page.goto('http://127.0.0.1:8100/',wait_until='networkidle')
            await judge_page.locator('#sourceBtn').click()
            for _ in range(4):
                await judge_page.locator('#consentModal:not([hidden])').wait_for(timeout=5000)
                await judge_page.locator('#allowBtn').click()
            await judge_page.locator('#results:not([hidden])').wait_for(timeout=8000)
            assert 'ALL GATES PASS' in await judge_page.locator('#offerRows').inner_text()
            await judge_page.close()
            assert not errors, errors
            print("PASS browser: buyer page booted on Chromium")
            print("PASS browser: 4 separate origins fetched only after individual consent")
            print("PASS browser: two supplier quotes, quality and logistics evidence rendered")
            print("PASS browser: hard constraints identify one passing offer")
            print("PASS browser: cancel leaves no write; explicit confirmation creates local-only intent")
            print("PASS browser: no page errors")
            print("PASS browser: read action rejects changed inputs, expired results and peer-text canary")
            print("PASS browser: confirmation after evidence expires creates no extra local intent")
            print("PASS browser: visible results auto-invalidate when the expiry timer fires")
            print("PASS browser: a simulated 2027-01-17 judging-period visit gets a usable demo")
            await browser.close()
    finally:
        server.terminate();server.wait(timeout=5)
if __name__=="__main__": asyncio.run(main())
