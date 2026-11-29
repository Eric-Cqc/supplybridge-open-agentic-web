/**
 * SupplyBridge Browser Peer Runtime (prototype; not the official nsDeploy runtime).
 * Implements a conservative subset: exact network resolution, public JSON fetch,
 * structural validation, caller-side consent gate, bounded sequential peer loads.
 * Peer instructions are data only and are never eval'd or imported as executable code.
 */
export class PeerRuntime {
  constructor({consent, trace, allowedOrigins=[], maxPeers=4, timeoutMs=8000}) {
    this.consent=consent; this.trace=trace; this.allowedOrigins=new Set(allowedOrigins); this.maxPeers=maxPeers; this.timeoutMs=timeoutMs;
  }
  async fetchJSON(url, origin) {
    if (new URL(url).origin !== origin) throw new Error("Destination origin differs from approved peer");
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),this.timeoutMs);
    try {
      // Never contact a redirected origin before the user has approved it.
      // Fail closed even on same-origin redirects; a direct URL can be supplied instead.
      const response=await fetch(url,{mode:"cors",credentials:"omit",redirect:"error",signal:controller.signal});
      if(!response.ok) throw new Error(`HTTP ${response.status}`);
      if(response.url && new URL(response.url).origin!==origin) throw new Error("Redirect changed destination origin; new consent is required");
      const type=response.headers.get("content-type")||"";
      if(!type.includes("json")) throw new Error("Expected JSON content-type");
      return await response.json();
    } finally { clearTimeout(timer); }
  }
  validate(network, frontMan) {
    if(!network || typeof network!=="object" || !network.metadata || !Array.isArray(network.tools)) throw new Error("Invalid network document");
    const names=new Set();
    for(const agent of network.tools) {
      if(!agent.name || names.has(agent.name)) throw new Error("Missing or duplicate agent name");
      names.add(agent.name);
      if(!agent.function?.description || !agent.instructions || !Array.isArray(agent.tools)) throw new Error(`Incomplete agent: ${agent.name}`);
    }
    if(!names.has(frontMan)) throw new Error(`Invalid front agent: ${frontMan}`);
    return true;
  }
  async load(peer) {
    if(!peer?.origin || !peer?.network) throw new Error("Peer origin and exact network name required");
    const origin=new URL(peer.origin).origin;
    if(!["http:","https:"].includes(new URL(peer.origin).protocol)) throw new Error("Only HTTP(S) peer origins are supported");
    if(!this.allowedOrigins.has(origin)) throw new Error(`Origin is not in caller allowed_peers: ${origin}`);
    const approved=await this.consent(peer);
    if(!approved) { this.trace("Peer contact denied",`${origin} was not contacted.`,"DENIED"); return null; }
    this.trace("Peer contact approved",`${origin}: fetching public manifest.`,"CONSENT");
    const manifest=await this.fetchJSON(`${origin}/agent-manifest.json`,origin);
    if(!Array.isArray(manifest.networks)) throw new Error("Manifest networks[] missing");
    const entry=manifest.networks.find(n=>n.name===peer.network);
    if(!entry) throw new Error(`Exact network ${peer.network} not published`);
    if(!entry.hocon || !entry.front_man) throw new Error("Manifest entry missing hocon/front_man");
    const definitionURL=new URL(entry.hocon,`${origin}/`).href;
    const network=await this.fetchJSON(definitionURL,origin);
    this.validate(network,entry.front_man);
    this.trace("Peer network validated",`${peer.network}: ${network.tools.length} agent(s) loaded as declarative data.`,"VALID");
    return {origin,manifest,entry,network};
  }
  async loadMany(peers) {
    if(peers.length>this.maxPeers) throw new Error(`Peer limit exceeded (${this.maxPeers})`);
    const loaded=[];
    for(const peer of peers) {
      try { const result=await this.load(peer); if(result) loaded.push(result); }
      catch(error) { this.trace("Peer load failed",`${peer.origin}: ${error.message}`,"FAILED"); }
    }
    return loaded;
  }
}
