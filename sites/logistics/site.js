import { boot } from "./runtime/index.js";
const status=document.querySelector("#assistant-status");
try { const b=await boot("#agent-app",{originUrl:new URL("./",import.meta.url).href,sandboxWorkerUrl:new URL("runtime/sandbox-worker.js",import.meta.url).href}); status.textContent=b.engine.byokKey?"Browser agent ready.":"Add your own provider key in AI model settings to run this agent."; } catch(e) { status.textContent="Agent runtime unavailable; static peer page remains usable."; console.error(e); }
