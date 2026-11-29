import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {assessOffer} from "../sites/buyer/constraint-engine.js";
import {InputRevisionGuard} from "../sites/buyer/revision-guard.js";

const read = async site => JSON.parse(await readFile(new URL(`../sites/${site}/demo-capability.json`,import.meta.url),"utf8"));
const mandate = {
 spec:"6205-2RS sealed deep-groove bearing, ISO 492 P0",
 quantity:1200,maxUnitPrice:18.50,requiredBy:"2026-12-04",destination:"Detroit, MI, USA"
};
const deliveryWindowDays=6;
async function baseline(){
 const offer=await read("supplier_alpha"),quality=await read("quality"),logistics=await read("logistics");
 return {offer,quality,logistics,freight:logistics.bySupplier.supplier_alpha,mandate:{...mandate},deliveryWindowDays,asOf:new Date('2026-11-28T00:00:00Z')};
}
test("normal evidence-matched Northstar offer passes every gate",async()=>{
 const input=await baseline(),result=assessOffer(input);
 assert.equal(result.pass,true);
 assert.deepEqual(Object.values(result.gates),[true,true,true,true,true,true,true,true]);
 assert.equal(result.landed,21310);
});
test("unrelated silicon wafer specification fails closed",async()=>{
 const input=await baseline();input.mandate.spec="Unrelated silicon wafers";
 const result=assessOffer(input);
 assert.equal(result.pass,false);assert.equal(result.gates.specification,false);
});
test("London destination cannot reuse Detroit stock or freight coverage",async()=>{
 const input=await baseline();input.mandate.destination="London, UK";
 const result=assessOffer(input);
 assert.equal(result.pass,false);assert.equal(result.gates.destination,false);
});
test("missing supplier specification evidence is not a pass",async()=>{
 const input=await baseline();delete input.offer.supportedSpecification;
 const result=assessOffer(input);
 assert.equal(result.pass,false);assert.equal(result.gates.specification,false);assert.equal(result.gates.evidence,false);
});
test("missing destination coverage evidence is not a pass",async()=>{
 const input=await baseline();delete input.offer.destinationCoverage;
 const result=assessOffer(input);
 assert.equal(result.pass,false);assert.equal(result.gates.destination,false);
});
test("missing freight destination and coverage evidence is not a pass",async()=>{
 const input=await baseline();delete input.freight.destination;delete input.freight.coverageEvidence;
 const result=assessOffer(input);
 assert.equal(result.pass,false);assert.equal(result.gates.destination,false);
});
test("quantity below supplier MOQ fails",async()=>{
 const input=await baseline();input.mandate.quantity=400;
 const result=assessOffer(input);
 assert.equal(result.pass,false);assert.equal(result.gates.quantity,false);
});
test("quantity above quality inspection capacity fails",async()=>{
 const input=await baseline();input.mandate.quantity=1600;
 const result=assessOffer(input);
 assert.equal(result.pass,false);assert.equal(result.gates.quantity,false);
});
test("offer with enough stock but missed delivery window fails",async()=>{
 const input=await baseline();input.offer.leadDays=9;
 const result=assessOffer(input);
 assert.equal(result.pass,false);assert.equal(result.gates.delivery,false);
});
test("input revision invalidates an already captured result and pending intent",()=>{
 const guard=new InputRevisionGuard();
 const token=guard.capture("spec|qty|date|destination");
 assert.equal(guard.isCurrent(token,"spec|qty|date|destination"),true);
 guard.invalidate();
 assert.equal(guard.isCurrent(token,"spec|qty|date|destination"),false);
});
test("late async peer response cannot commit after mandate changes",async()=>{
 const guard=new InputRevisionGuard();
 const token=guard.capture("Detroit|bearing");
 let release;
 const delayed=new Promise(resolve=>{release=resolve});
 const task=(async()=>{const response=await delayed;return guard.isCurrent(token,"Detroit|bearing")?response:null;})();
 guard.invalidate();
 release({quote:"stale Detroit quote"});
 assert.equal(await task,null);
});
test("a fresh mandate can be captured after invalidation",()=>{
 const guard=new InputRevisionGuard();
 const first=guard.capture("Detroit|bearing");guard.invalidate();
 const second=guard.capture("London|silicon");
 assert.equal(guard.isCurrent(first,"Detroit|bearing"),false);
 assert.equal(guard.isCurrent(second,"London|silicon"),true);
});


test("expired supplier quote fails freshness gate", async () => {
  const { assessOffer } = await import("../sites/buyer/constraint-engine.js");
  const offer={kind:"supplier_quote",simulation:true,supportedSpecification:"bearing",destinationCoverage:["Detroit"],coverageEvidence:{specification:"s",destination:"d"},unitPrice:10,available:100,moq:1,leadDays:1,evidence:"e",quoteExpiresAt:"2026-11-27T00:00:00Z"};
  const quality={kind:"quality_capacity",simulation:true,supportedSpecifications:["bearing"],destinationCoverage:["Detroit"],coverageEvidence:{specification:"s",destination:"d"},capacity:100,slotDays:1,evidence:"q"};
  const logistics={kind:"freight_routes",simulation:true,destinationCoverage:["Detroit"],coverageEvidence:{destination:"d"},evidence:"l"};
  const freight={destination:"Detroit",rate:1,days:1,lane:"DTT-1",coverageEvidence:"f"};
  const result=assessOffer({offer,mandate:{spec:"bearing",destination:"Detroit",quantity:10,maxUnitPrice:20},quality,logistics,freight,deliveryWindowDays:10,asOf:new Date("2026-11-28T00:00:00Z")});
  assert.equal(result.gates.quoteFreshness,false); assert.equal(result.pass,false);
});

test("wrong peer capability category fails closed", async () => {
  const { assessOffer } = await import("../sites/buyer/constraint-engine.js");
  const offer={kind:"quality_capacity",simulation:true,quoteExpiresAt:"2026-12-31T00:00:00Z"};
  const result=assessOffer({offer,mandate:{},quality:{kind:"quality_capacity"},logistics:{kind:"freight_routes"},freight:{},deliveryWindowDays:1,asOf:new Date("2026-11-28T00:00:00Z")});
  assert.equal(result.gates.category,false); assert.equal(result.pass,false);
});
