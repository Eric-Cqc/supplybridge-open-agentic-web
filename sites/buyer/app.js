import {PeerRuntime} from "./prototype-peer-runtime.js";
import {assessAll, validateAllocationPlan} from "./constraint-engine.js";
import {InputRevisionGuard} from "./revision-guard.js";
import {escapeHtml as esc} from "./escape-html.js";
import {setResultReader, readSharedResults, safeCurrentSnapshot} from "./result-share.js";
const $ = id => document.getElementById(id);
// Demo dates remain relative to the visitor's local date; no real delivery is implied.
const demoDue=new Date(); demoDue.setDate(demoDue.getDate()+6);
const pad=value=>String(value).padStart(2,'0');
$('due').value=`${demoDue.getFullYear()}-${pad(demoDue.getMonth()+1)}-${pad(demoDue.getDate())}`;
const peers = [
 {id:"supplier_alpha",name:"Northstar Components",origin:"http://127.0.0.1:8101",network:"northstar_supply",kind:"supplier"},
 {id:"supplier_beta",name:"Meridian Industrial",origin:"http://127.0.0.1:8102",network:"meridian_supply",kind:"supplier"},
 {id:"quality",name:"Verity Quality Services",origin:"http://127.0.0.1:8103",network:"verity_quality",kind:"quality"},
 {id:"logistics",name:"RouteCraft Freight",origin:"http://127.0.0.1:8104",network:"routecraft_logistics",kind:"logistics"}
];
let offers=[], quality=null, logistics=null, pendingWrite=null, activeMandate=null, currentResultsRevision=-1, expiryTimer=null;
const revisionGuard = new InputRevisionGuard();
const trace = (title,detail,status="OK") => {
 const li=document.createElement("li");
 li.innerHTML=`<span class="trace-dot"></span><div><b></b><small></small></div><time></time>`;
 li.querySelector("b").textContent=title; li.querySelector("small").textContent=detail; li.querySelector("time").textContent=status;
 $("trace").prepend(li);
};

const requestConsent = peer => new Promise(resolve=>{
 $("consentText").textContent=`SupplyBridge wants to retrieve the public manifest and exact network "${peer.network}" from ${peer.name} for ${peer.kind} evidence.`;
 $("consentOrigin").textContent=peer.origin;
 $("consentModal").hidden=false;
 const done=value=>{$("consentModal").hidden=true;$("allowBtn").removeEventListener("click",yes);$("denyBtn").removeEventListener("click",no);resolve(value)};
 const yes=()=>done(true),no=()=>done(false);
 $("allowBtn").addEventListener("click",yes);$("denyBtn").addEventListener("click",no);
});
const buyerManifest = await (await fetch("./agent-manifest.json",{credentials:"omit"})).json();
const runtime = new PeerRuntime({consent:requestConsent,trace,allowedOrigins:buyerManifest.allowed_peers||[],maxPeers:4,timeoutMs:8000});
function getMandate(){
 const qty=Number($("qty").value),budget=Number($("budget").value),spec=$("spec").value.trim(),due=$("due").value,destination=$("destination").value.trim();
 if(!spec||!destination||!Number.isFinite(qty)||qty<=0||!Number.isFinite(budget)||budget<=0||!due) throw new Error("Please enter valid specification, quantity, unit budget, due date and destination.");
 return {spec,quantity:qty,maxUnitPrice:budget,requiredBy:due,destination};
}
async function fetchPeerCapability(item, mandate){
 const response=await runtime.fetchJSON(`${item.origin}/demo-capability.json`,item.origin);
 if(response.simulation!==true) throw new Error("Peer capability lacks explicit simulation flag");
 response.mandate=mandate;
 return response;
}
function daysUntil(date){const now=new Date();const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());return Math.ceil((new Date(date+"T00:00:00")-today)/86400000)}

function evaluate(){
 const mandate=getMandate();
 const deliveryWindow=daysUntil(mandate.requiredBy);
 offers=assessAll({offers,mandate,quality,logistics,deliveryWindowDays:deliveryWindow});
 return mandate;
}
function mandateFingerprint(mandate){return JSON.stringify({spec:mandate.spec.trim().replace(/\s+/g," ").toLowerCase(),quantity:mandate.quantity,maxUnitPrice:mandate.maxUnitPrice,requiredBy:mandate.requiredBy,destination:mandate.destination.trim().replace(/\s+/g," ").toLowerCase()});}
function invalidateResults(reason="Procurement inputs changed"){
 if(expiryTimer!==null){clearTimeout(expiryTimer);expiryTimer=null;}
 revisionGuard.invalidate();
 currentResultsRevision=-1;
 offers=[];quality=null;logistics=null;activeMandate=null;pendingWrite=null;
 $("results").hidden=true;$("emptyState").hidden=false;
 $("emptyState").querySelector("b").textContent="Results invalidated";
 $("emptyState").querySelector("p").textContent=reason+". Run discovery again to obtain evidence for the current mandate.";
 $("prepareBtn").disabled=true;
 $("resultState").textContent="Inputs changed · re-discovery required";
 $("writeModal").hidden=true;
}
function assertCurrent(revision,fingerprint){
 try{return revisionGuard.isCurrent({revision,fingerprint},mandateFingerprint(getMandate()));}catch{return false;}
}
setResultReader(()=>safeCurrentSnapshot({
 current:!$('results').hidden && currentResultsRevision===revisionGuard.revision && !!activeMandate && assertCurrent(currentResultsRevision,mandateFingerprint(activeMandate)),
 offers,mandate:activeMandate,quality,logistics,
 deliveryWindowDays:activeMandate?daysUntil(activeMandate.requiredBy):NaN,
}));
function scheduleExpiry(){
 if(expiryTimer!==null)clearTimeout(expiryTimer);
 const earliest=Math.min(...offers.map(o=>Date.parse(o.quoteExpiresAt)));
 if(!Number.isFinite(earliest)){invalidateResults('Quote expiry is unavailable');return;}
 const delay=Math.min(Math.max(0,earliest-Date.now()),2147483647);
 expiryTimer=setTimeout(()=>{
  expiryTimer=null;
  if(!readSharedResults().ready)invalidateResults('Evidence expired or cannot be verified');
  else scheduleExpiry();
 },delay);
}
function checkVisibleResults(){if(!$('results').hidden && !readSharedResults().ready)invalidateResults('Evidence expired or cannot be verified');}
window.addEventListener('focus',checkVisibleResults);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkVisibleResults();});

function render(revision,fingerprint){
 if(!assertCurrent(revision,fingerprint)) return false;
 const mandate=evaluate();
 if(!assertCurrent(revision,fingerprint)) return false;
 $("emptyState").hidden=true;$("results").hidden=false;
 const passing=offers.filter(o=>o.pass);
 $("summaryStrip").innerHTML=`<div class="summary-cell"><small>OFFERS RECEIVED</small><strong>${offers.length} / 2</strong></div><div class="summary-cell"><small>HARD-CONSTRAINT MATCHES</small><strong>${passing.length}</strong></div><div class="summary-cell"><small>REQUIRED DELIVERY WINDOW</small><strong>${daysUntil(mandate.requiredBy)} days</strong></div>`;
 $("offerRows").innerHTML="";
 offers.forEach(o=>{
  const tr=document.createElement("tr");
  tr.innerHTML=`<td><strong></strong><small></small></td><td></td><td></td><td></td><td></td><td><span class="fit"></span><small class="gate-detail"></small></td>`;
  tr.children[0].querySelector("strong").textContent=o.name+" · SIMULATED";
  tr.children[0].querySelector("small").textContent=(o.evidence||"Evidence missing")+" · "+(o.cert||"Certification evidence missing")+" · Quote valid until "+(o.quoteExpiresAt||"unknown");
  tr.children[1].textContent=Number.isFinite(o.unitPrice)?"$"+o.unitPrice.toFixed(2):"N/A";
  tr.children[2].textContent=Number.isInteger(o.available)?o.available.toLocaleString()+" units":"Unknown";
  const freight=o.freight;
  tr.children[3].textContent=Number.isInteger(o.leadDays)&&Number.isInteger(freight?.days)&&Number.isInteger(quality?.slotDays)?(o.leadDays+freight.days+quality.slotDays)+" days incl. QA":"Unknown";
  tr.children[4].textContent=o.landed===null?"N/A":"$"+o.landed.toLocaleString(undefined,{maximumFractionDigits:2});
  const fit=tr.children[5].querySelector("span");
  fit.textContent=o.pass?"ALL GATES PASS":`FAIL: ${Object.entries(o.gates).filter(([,v])=>!v).map(([k])=>k.toUpperCase()).join(" / ")}`;
  fit.className="fit "+(o.pass?"pass":"fail");
  tr.children[5].querySelector(".gate-detail").textContent=Object.entries(o.gates).map(([k,v])=>`${k}: ${v?"pass":"fail"}`).join(" · ");
  $("offerRows").appendChild(tr);
 });
 $("qualityCard").innerHTML=`<div class="evidence-card"><b>${esc(quality.name||"Quality provider")} · SIMULATED</b><br>${esc(quality.scope||"Inspection scope missing")}<br>Capacity: ${Number.isInteger(quality.capacity)?quality.capacity.toLocaleString()+" units":"Unknown"} · Slot: ${Number.isInteger(quality.slotDays)?quality.slotDays+" days":"Unknown"}<br>Specification: ${esc(Array.isArray(quality.supportedSpecifications)?quality.supportedSpecifications.join("; "):"Unknown")}<br>Destination: ${esc(Array.isArray(quality.destinationCoverage)?quality.destinationCoverage.join("; "):"Unknown")}<br>Evidence: ${esc(quality.evidence||"Missing")}</div>`;
 $("logisticsCard").innerHTML=`<div class="evidence-card"><b>${esc(logistics.name||"Logistics provider")} · SIMULATED</b><br>${logistics.bySupplier&&typeof logistics.bySupplier==="object"?Object.entries(logistics.bySupplier).map(([k,v])=>`${esc(k)}: ${esc(v?.days??"?")} days / ${esc(v?.rate??"?")} / ${esc(v?.destination??"destination unknown")}`).join("<br>"):"Route coverage unavailable"}<br>Evidence: ${esc(logistics.evidence||"Missing")}</div>`;
 const best=passing.sort((a,b)=>a.landed-b.landed)[0];
 $("recommendation").textContent=best?`${best.name} passes every required evidence and hard-constraint gate. This is simulated only; independently verify all claims before any real purchase.`:"No offer satisfies every required evidence and hard constraint. Missing or mismatched specification/destination evidence fails closed.";
 $("prepareBtn").disabled=!best;
 $("resultState").textContent=passing.length+" of "+offers.length+" pass all gates";
 currentResultsRevision=revision;
 activeMandate=mandate;
 scheduleExpiry();
 return true;
}

async function discover(){
 let mandate;
 try{mandate=getMandate()}catch(e){alert(e.message);return}
 const revision=revisionGuard.revision, fingerprint=mandateFingerprint(mandate);
 $("sourceBtn").disabled=true;$("sourceBtn").textContent="Requesting peer evidence…";
 if(expiryTimer!==null){clearTimeout(expiryTimer);expiryTimer=null;}
 offers=[];quality=null;logistics=null;pendingWrite=null;activeMandate=null;currentResultsRevision=-1;
 $("prepareBtn").disabled=true;$("writeModal").hidden=true;
 $("results").hidden=true;$("emptyState").hidden=false;
 const loaded=[];
 for(const requestedPeer of peers){
  if(!assertCurrent(revision,fingerprint)) break;
  try{
   const item=await runtime.load(requestedPeer);
   if(!assertCurrent(revision,fingerprint)) break;
   if(item) loaded.push(item);
  }catch(e){trace("Peer network unavailable",`${requestedPeer.name}: ${e.message}`,"FAILED");}
 }
 if(!assertCurrent(revision,fingerprint)){trace("Stale discovery discarded","Inputs changed while peer consent/network loading was in progress; no stale result will be shown.","STALE");$("sourceBtn").disabled=false;$("sourceBtn").innerHTML='Discover and request offers <span>→</span>';return;}
 for(const item of loaded){
  if(!assertCurrent(revision,fingerprint)){trace("Stale discovery discarded","Inputs changed while reading peer evidence.","STALE");$("sourceBtn").disabled=false;$("sourceBtn").innerHTML='Discover and request offers <span>→</span>';return;}
  const peer=peers.find(p=>p.network===item.entry.name);
  try{
   const data=await fetchPeerCapability(item,mandate);
   if(!assertCurrent(revision,fingerprint)){trace("Stale peer result discarded",`${peer.name} responded after buyer inputs changed.`,"STALE");$("sourceBtn").disabled=false;$("sourceBtn").innerHTML='Discover and request offers <span>→</span>';return;}
   if(peer.kind==="supplier") offers.push({...data,peer:{id:peer.id}});
   if(peer.kind==="quality") quality=data;
   if(peer.kind==="logistics") logistics=data;
   trace("Simulated read action completed",`${peer.name}: ${peer.kind} fixture returned; no external business system accessed.`,"SIMULATED");
  }catch(e){trace("Peer capability unavailable",`${peer.name}: ${e.message}`,"FAILED");}
 }
 if(!assertCurrent(revision,fingerprint)){trace("Stale discovery discarded","The mandate changed before results could be rendered.","STALE");$("sourceBtn").disabled=false;$("sourceBtn").innerHTML='Discover and request offers <span>→</span>';return;}
 if(!quality||!logistics) {
  trace("Partial result","Quality or logistics peer unavailable. Evidence is incomplete; no recommendation or purchase intent can be prepared.","INCOMPLETE");
  $("resultState").textContent="Incomplete peer evidence";
  $("prepareBtn").disabled=true;
 } else if(!offers.length){$("resultState").textContent="No quote result";trace("No quote result","Both supplier peers denied or unavailable.","EMPTY");}
 else render(revision,fingerprint);
 $("sourceBtn").disabled=false;$("sourceBtn").innerHTML='Refresh peer evidence <span>→</span>';
}
$("sourceBtn").addEventListener("click",discover);

$("prepareBtn").addEventListener("click",()=>{
 let mandate;
 try{mandate=getMandate()}catch{return}
 const fingerprint=mandateFingerprint(mandate);
 if(currentResultsRevision!==revisionGuard.revision || !activeMandate || mandateFingerprint(activeMandate)!==fingerprint || !assertCurrent(revisionGuard.revision,fingerprint)){
  invalidateResults("The current inputs no longer match the evidence");return;
 }
 if(!readSharedResults().ready){invalidateResults("Evidence expired or cannot be verified");return;}
 evaluate();
 const best=offers.filter(o=>o.pass).sort((a,b)=>a.landed-b.landed)[0];
 if(!best || !quality || !logistics)return;
 pendingWrite={mandate,best,revision:revisionGuard.revision,fingerprint};
 $("writeDetails").innerHTML=`<b>SIMULATED PURCHASE INTENT</b><br>Supplier: ${esc(best.name)}<br>SKU: ${esc(best.sku)}<br>Specification: ${esc(mandate.spec)}<br>Destination: ${esc(mandate.destination)}<br>Quantity: ${mandate.quantity.toLocaleString()}<br>Unit price: $${best.unitPrice.toFixed(2)}<br>Estimated landed total: $${best.landed.toLocaleString()}<br>Required by: ${esc(mandate.requiredBy)}<br>Evidence: ${esc(best.evidence)} / ${esc(quality.evidence)} / ${esc(logistics.evidence)}`;
 $("writeModal").hidden=false;
});
$("cancelWrite").addEventListener("click",()=>{$("writeModal").hidden=true;pendingWrite=null;});
$("confirmWrite").addEventListener("click",()=>{
 if(!pendingWrite)return;
 if(pendingWrite.revision!==revisionGuard.revision || !assertCurrent(pendingWrite.revision,pendingWrite.fingerprint)){
  $("writeModal").hidden=true;pendingWrite=null;invalidateResults("Inputs changed before confirmation");return;
 }
 if(!readSharedResults().ready){invalidateResults("Evidence expired or cannot be verified before confirmation");return;}
 evaluate();
 const latest=offers.find(o=>o.peer?.id===pendingWrite.best.peer?.id);
 if(!latest || !latest.pass || latest.landed!==pendingWrite.best.landed || latest.unitPrice!==pendingWrite.best.unitPrice){
  invalidateResults("The selected simulated offer no longer passes the current checks");return;
 }
 const receipt={id:"DEMO-INTENT-"+Date.now(),status:"LOCAL_SIMULATION_ONLY",createdAt:new Date().toISOString(),supplier:pendingWrite.best.name,quantity:pendingWrite.mandate.quantity,specification:pendingWrite.mandate.spec,destination:pendingWrite.mandate.destination};
 const key="supplybridge-demo-intents";
 const list=JSON.parse(localStorage.getItem(key)||"[]");list.push(receipt);localStorage.setItem(key,JSON.stringify(list));
 $("writeModal").hidden=true;
 trace("Local demo intent confirmed",`${receipt.id} saved in this browser only. No supplier, payment, inventory reservation or order system contacted.`,"LOCAL ONLY");
 $("resultState").textContent="Demo intent saved locally";
 pendingWrite=null;
});
for(const id of ["spec","qty","budget","due","destination"]){
 $(id).addEventListener("input",()=>invalidateResults(`The ${id} field changed`));
 $(id).addEventListener("change",()=>invalidateResults(`The ${id} field changed`));
}
trace("Browser runtime initialized","Buyer network parsed locally. Peer fetches require per-origin consent; no model key configured.","READY");
const p12Offers=[
 {supplierKey:"supplier_alpha",unitPrice:16.8,available:1500,moq:70,maxOrderQuantity:1500},
 {supplierKey:"supplier_beta",unitPrice:15.4,available:1000,moq:100,maxOrderQuantity:1000}
];
if($("p12TestFailBtn")){
 $("p12TestFailBtn").addEventListener("click",()=>{
  const out=validateAllocationPlan({
   allocations:[{supplierKey:"supplier_alpha",quantity:55},{supplierKey:"supplier_beta",quantity:65}],
   offers:p12Offers,
   mandate:{quantity:120,maxTotalBudget:2500},
   consentReceipts:{supplier_alpha:{status:"approved",revoked:false},supplier_beta:{status:"denied",revoked:false}}
  });
  $("p12GuardOut").textContent="BLOCKED (valid="+out.valid+"):\n"+JSON.stringify(out,null,2);
  trace("P12 guard blocked invalid allocation",out.violations.map(v=>v.code).join(", "),"BLOCKED");
 });
}
if($("p12TestPassBtn")){
 $("p12TestPassBtn").addEventListener("click",()=>{
  const out=validateAllocationPlan({
   allocations:[{supplierKey:"supplier_alpha",quantity:120}],
   offers:p12Offers,
   mandate:{quantity:120,maxTotalBudget:2500},
   consentReceipts:{supplier_alpha:{status:"approved",revoked:false}}
  });
  $("p12GuardOut").textContent="PASSED (valid="+out.valid+"):\n"+JSON.stringify(out,null,2);
  trace("P12 guard verified authorized allocation","120 pcs allocated to approved Northstar within signed MOQ 70..1500.","VERIFIED");
 });
}
