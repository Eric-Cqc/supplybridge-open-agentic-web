import { assessAll } from './constraint-engine.js';

const NOT_READY = Object.freeze({simulation:true,ready:false,note:'Current demo results are missing, stale or cannot be verified; run discovery again.'});
const peerLabels = Object.freeze({supplier_alpha:'Northstar Components',supplier_beta:'Meridian Industrial'});
const gateNames = ['category','quoteFreshness','specification','destination','price','quantity','delivery','evidence'];
let reader = () => NOT_READY;

// Called only from the buyer page after its existing consent/discovery flow.
export function setResultReader(next) { reader = next; }
export function readSharedResults() { return reader(); }

// Only the fixed peer identifiers, typed numbers and gate flags leave the page.
// In particular, peer-provided names, notes, evidence, HTML, and buyer input are
// never copied. Reassess the authoritative source on every read, not the DOM.
export function safeCurrentSnapshot({current,offers,mandate,quality,logistics,deliveryWindowDays}, now = new Date()) {
  if (!current || !Array.isArray(offers) || offers.length === 0 || offers.length > 2 || !mandate || quality?.simulation !== true || logistics?.simulation !== true || !Number.isFinite(now.getTime())) return {...NOT_READY};
  if (new Set(offers.map(o=>o?.peer?.id)).size !== offers.length || offers.some(o => o?.simulation !== true || !Object.hasOwn(peerLabels,o?.peer?.id) || !Number.isFinite(Date.parse(o?.quoteExpiresAt)) || Date.parse(o.quoteExpiresAt) <= now.getTime())) return {...NOT_READY};
  const checked = assessAll({offers,mandate,quality,logistics,deliveryWindowDays,asOf:now});
  if (checked.some(o => !o.gates.quoteFreshness)) return {...NOT_READY};
  return {
    simulation:true, ready:true,
    note:'Synthetic fixture-derived values only, not real offers, orders, reservations, payments or verified availability.',
    offers:checked.map(o => ({
      peer:peerLabels[o.peer.id],
      unitPrice: Number.isFinite(o.unitPrice) ? o.unitPrice : null,
      available: Number.isInteger(o.available) ? o.available : null,
      pass: o.pass === true,
      gates:Object.fromEntries(gateNames.map(k=>[k,o.gates[k]===true])),
    })),
  };
}
