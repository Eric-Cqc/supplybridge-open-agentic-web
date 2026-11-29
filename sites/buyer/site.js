import { boot } from "./runtime/index.js";
const status=document.querySelector("#assistant-status");
try {
  const { engine } = await boot("#agent-app", {
    originUrl: new URL("./", import.meta.url).href,
    sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", import.meta.url).href,
  });
  status.textContent = engine.publisherFundedLLM
    ? "Official browser runtime ready. The site provides model access."
    : engine.byokKey ? "Official browser runtime ready."
      : "Official browser runtime ready. Open AI model settings to use your provider.";
} catch (error) {
  status.textContent = `Agent runtime unavailable: ${error?.message || String(error)}`;
  status.title = status.textContent;
  status.dataset.runtimeError = "true";
  console.error(error);
}
