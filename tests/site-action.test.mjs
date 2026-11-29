import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {ActionRegistry} from '../sites/buyer/runtime/actions.js';
import {AgentNetwork} from '../sites/buyer/runtime/kernel.js';
import {runAgent} from '../sites/buyer/runtime/runner.js';
import {TraceBus} from '../sites/buyer/runtime/trace.js';
import {registerActions} from '../sites/buyer/site-actions.js';
import {safeCurrentSnapshot,setResultReader} from '../sites/buyer/result-share.js';
import {ScriptedModel} from '../vendor/official-reference/skills/agentify-website/templates/tests/scripted_model.mjs';

const BASE='http://127.0.0.1:8100', NETWORK='buyer_procurement';
const sample=async site=>JSON.parse(await readFile(new URL(`../sites/${site}/demo-capability.json`,import.meta.url),'utf8'));
async function input(){
  const offer=await sample('supplier_alpha');
  return {current:true,offers:[{...offer,peer:{id:'supplier_alpha'}}],quality:await sample('quality'),logistics:await sample('logistics'),
    mandate:{spec:'6205-2RS sealed deep-groove bearing, ISO 492 P0',quantity:1200,maxUnitPrice:18.50,requiredBy:'2026-12-04',destination:'Detroit, MI, USA'},deliveryWindowDays:6};
}
const NOW=new Date('2026-11-28T00:00:00Z');

test('invisible, stale, malformed or expired results return no values',async()=>{
  const base=await input();
  for(const scenario of [
    {...base,current:false},
    {...base,offers:[]},
    {...base,offers:[{...base.offers[0],quoteExpiresAt:'2000-01-01T00:00:00Z'}]},
    {...base,offers:[{...base.offers[0],quoteExpiresAt:'not a date'}]},
    {...base,offers:[{...base.offers[0],peer:{id:'unknown'}}]},
  ]) {
    const result=safeCurrentSnapshot(scenario,NOW);
    assert.equal(result.ready,false);
    assert.equal('offers' in result,false);
  }
});

test('typed summary does not expose arbitrary peer strings or buyer input',async()=>{
  const base=await input(), marker='SYNTHETIC_SENSITIVE_CANARY_12345';
  base.quality.scope=marker; base.quality.evidence=marker;
  base.offers[0].name=marker; base.offers[0].evidence=marker;
  const result=safeCurrentSnapshot(base,NOW);
  assert.equal(result.ready,true);
  assert.equal(result.offers[0].peer,'Northstar Components');
  assert.equal(JSON.stringify(result).includes(marker),false);
  assert.equal(JSON.stringify(result).includes(base.mandate.spec),false);
  assert.equal(JSON.stringify(result).includes(base.mandate.destination),false);
});

test('official agent loop can call the local read tool using a scripted model',async()=>{
  const base=await input(); setResultReader(()=>safeCurrentSnapshot(base,NOW));
  const config=JSON.parse(await readFile(new URL('../sites/buyer/buyer_procurement.network.json',import.meta.url)));
  const manifest=JSON.parse(await readFile(new URL('../sites/buyer/agent-manifest.json',import.meta.url)));
  const network=new AgentNetwork(config,NETWORK), registry=new ActionRegistry();
  await registerActions({register:definition=>registry.register({base:BASE,network:NETWORK},definition)});
  const model=new ScriptedModel([{tool:'website_read_demo_results',arguments:{}},{text:'The shown results are simulated.'}]);
  const frontMan=network.findFrontMan();
  const ctx={network,manifest,actions:registry,baseOrigin:BASE,displayOrigin:'127.0.0.1:8100',trace:new TraceBus(),isTop:true,frontMan,history:[],llm:model};
  await runAgent(ctx,frontMan,'Read the visible demo results',null,[]);
  assert.ok(model.toolNames(0).includes('website_read_demo_results'));
  const receipt=model.toolResults(1)[0];
  assert.equal(receipt.status,'succeeded');
  assert.equal(receipt.result.ready,true);
  assert.equal(receipt.result.simulation,true);
});
