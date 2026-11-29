import test from "node:test";
import assert from "node:assert/strict";
import {PeerRuntime} from "../sites/buyer/prototype-peer-runtime.js";
import {escapeHtml} from "../sites/buyer/escape-html.js";
import {createServer} from "node:http";
const origin="https://peer.example";
const manifest={networks:[{name:"parts",front_man:"parts_front",hocon:"./parts.network.json"}]};
const network={metadata:{description:"test"},tools:[{name:"parts_front",function:{description:"returns a test quote"},instructions:"Use only fixture facts",tools:[]}]};
function response(value){return new Response(JSON.stringify(value),{status:200,headers:{"content-type":"application/json","access-control-allow-origin":"*"}});}
test("loads exact peer network only after consent and allowlist",async()=>{
 const old=globalThis.fetch; const urls=[];
 globalThis.fetch=async url=>{urls.push(String(url));return urls.length===1?response(manifest):response(network)};
 try{
  const runtime=new PeerRuntime({consent:async()=>true,trace:()=>{},allowedOrigins:[origin]});
  const result=await runtime.load({origin,network:"parts"});
  assert.equal(result.entry.name,"parts");assert.equal(result.network.tools[0].name,"parts_front");assert.equal(urls.length,2);
 } finally {globalThis.fetch=old;}
});
test("denied peer is never fetched",async()=>{
 const old=globalThis.fetch;let count=0;globalThis.fetch=async()=>{count++;throw new Error("must not fetch")};
 try{
  const runtime=new PeerRuntime({consent:async()=>false,trace:()=>{},allowedOrigins:[origin]});
  assert.equal(await runtime.load({origin,network:"parts"}),null);assert.equal(count,0);
 } finally {globalThis.fetch=old;}
});
test("origin outside allowlist fails closed before contact",async()=>{
 const runtime=new PeerRuntime({consent:async()=>true,trace:()=>{},allowedOrigins:[]});
 await assert.rejects(()=>runtime.load({origin,network:"parts"}),/not in caller allowed_peers/);
});
test("missing exact network name fails rather than fallback",async()=>{
 const old=globalThis.fetch;globalThis.fetch=async()=>response({networks:[{name:"other",front_man:"x",hocon:"./x.json"}]});
 try{
  const runtime=new PeerRuntime({consent:async()=>true,trace:()=>{},allowedOrigins:[origin]});
  await assert.rejects(()=>runtime.load({origin,network:"parts"}),/Exact network parts not published/);
 } finally {globalThis.fetch=old;}
});
test("duplicate or missing front agent rejected",()=>{
 const runtime=new PeerRuntime({consent:async()=>true,trace:()=>{},allowedOrigins:[origin]});
 assert.throws(()=>runtime.validate({metadata:{},tools:[{name:"a",function:{description:"x"},instructions:"x",tools:[]},{name:"a",function:{description:"x"},instructions:"x",tools:[]}]}, "a"),/duplicate/);
 assert.throws(()=>runtime.validate(network,"not_here"),/Invalid front agent/);
});

test("cross-origin redirect is rejected after initial consent",async()=>{
 const old=globalThis.fetch;
 globalThis.fetch=async()=>({ok:true,url:"https://redirect.example/agent-manifest.json",headers:{get:()=>"application/json"},json:async()=>manifest});
 try{
  const runtime=new PeerRuntime({consent:async()=>true,trace:()=>{},allowedOrigins:[origin]});
  await assert.rejects(()=>runtime.load({origin,network:"parts"}),/Redirect changed destination origin/);
 } finally {globalThis.fetch=old;}
});


test("offline peer is reported as failed and never counted as loaded",async()=>{
 const old=globalThis.fetch; const events=[]; globalThis.fetch=async()=>{throw new TypeError("Failed to fetch")};
 try { const runtime=new PeerRuntime({consent:async()=>true,trace:(...args)=>events.push(args),allowedOrigins:[origin]}); const loaded=await runtime.loadMany([{origin,network:"parts"}]); assert.equal(loaded.length,0); assert.ok(events.some(e=>e[2]==="FAILED")); } finally {globalThis.fetch=old;}
});

test("a manifest cannot cause contact to a different origin",async()=>{
 const old=globalThis.fetch, urls=[];
 globalThis.fetch=async (url,options)=>{urls.push([String(url),options]);return response({networks:[{name:"parts",front_man:"x",hocon:"https://other.example/network.json"}]})};
 try {const runtime=new PeerRuntime({consent:async()=>true,trace:()=>{},allowedOrigins:[origin]});
  await assert.rejects(()=>runtime.load({origin,network:"parts"}),/Destination origin differs/);
  assert.equal(urls.length,1);assert.equal(urls[0][1].redirect,"error");
 } finally {globalThis.fetch=old;}
});

test("peer and buyer strings cannot become HTML markup",()=>{
 assert.equal(escapeHtml('<img src=x onerror="alert(1)"> & \'x\''), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;x&#39;');
});

test("a real HTTP redirect does not contact the unapproved target",async()=>{
 let targetRequests=0;
 const target=createServer((req,res)=>{targetRequests++;res.end("{}");});
 await new Promise(resolve=>target.listen(0,"127.0.0.1",resolve));
 const source=createServer((req,res)=>{res.writeHead(302,{location:`http://127.0.0.1:${target.address().port}/leak`});res.end();});
 await new Promise(resolve=>source.listen(0,"127.0.0.1",resolve));
 try {
  const sourceOrigin=`http://127.0.0.1:${source.address().port}`;
  const runtime=new PeerRuntime({consent:async()=>true,trace:()=>{},allowedOrigins:[sourceOrigin]});
  await assert.rejects(()=>runtime.load({origin:sourceOrigin,network:"parts"}));
  assert.equal(targetRequests,0);
 } finally { await Promise.all([new Promise(resolve=>source.close(resolve)),new Promise(resolve=>target.close(resolve))]); }
});
