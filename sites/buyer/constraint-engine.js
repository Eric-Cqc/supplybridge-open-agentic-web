/**
 * Conservative deterministic procurement gate evaluator.
 * Unknown, absent, malformed or mismatched evidence is a FAIL, never a pass.
 * Matching is normalized exact equality (trim, collapse whitespace, case-insensitive).
 */
export function normalizeExact(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US") : "";
}
const finiteNonNegative = value => typeof value === "number" && Number.isFinite(value) && value >= 0;
const positiveInt = value => Number.isInteger(value) && value > 0;
const exactCoverage = (actual, requested) => {
  const target = normalizeExact(requested);
  return !!target && Array.isArray(actual) && actual.some(item => normalizeExact(item) === target);
};
export function assessOffer({offer, mandate, quality, logistics, freight, deliveryWindowDays, asOf = new Date()}) {
  const gates = {};
  gates.category = offer?.kind === "supplier_quote" && quality?.kind === "quality_capacity" && logistics?.kind === "freight_routes";
  const expiresAt = typeof offer?.quoteExpiresAt === "string" ? Date.parse(offer.quoteExpiresAt) : NaN;
  gates.quoteFreshness = Number.isFinite(expiresAt) && Number.isFinite(asOf?.getTime?.()) && expiresAt > asOf.getTime();
  gates.specification = !!normalizeExact(mandate?.spec) &&
    normalizeExact(offer?.supportedSpecification) === normalizeExact(mandate.spec) &&
    exactCoverage(quality?.supportedSpecifications, mandate.spec) &&
    !!offer?.coverageEvidence?.specification &&
    !!quality?.coverageEvidence?.specification;
  gates.destination = !!normalizeExact(mandate?.destination) &&
    exactCoverage(offer?.destinationCoverage, mandate.destination) &&
    normalizeExact(freight?.destination) === normalizeExact(mandate.destination) &&
    exactCoverage(logistics?.destinationCoverage, mandate.destination) &&
    !!offer?.coverageEvidence?.destination &&
    !!freight?.coverageEvidence &&
    !!logistics?.coverageEvidence?.destination &&
    !!freight?.coverageEvidence &&
    finiteNonNegative(freight?.rate) &&
    !!freight?.lane;
  gates.price = finiteNonNegative(offer?.unitPrice) &&
    finiteNonNegative(mandate?.maxUnitPrice) &&
    offer.unitPrice <= mandate.maxUnitPrice;
  gates.quantity = positiveInt(mandate?.quantity) &&
    Number.isInteger(offer?.available) && offer.available >= mandate.quantity &&
    positiveInt(offer?.moq) && mandate.quantity >= offer.moq &&
    Number.isInteger(quality?.capacity) && quality.capacity >= mandate.quantity;
  const lead = offer?.leadDays, freightDays = freight?.days, qaDays = quality?.slotDays;
  gates.delivery = Number.isInteger(lead) && lead >= 0 &&
    Number.isInteger(freightDays) && freightDays >= 0 &&
    Number.isInteger(qaDays) && qaDays >= 0 &&
    Number.isFinite(deliveryWindowDays) && deliveryWindowDays >= 0 &&
    lead + freightDays + qaDays <= deliveryWindowDays;
  gates.evidence = offer?.simulation === true && quality?.simulation === true &&
    logistics?.simulation === true && !!offer?.evidence && !!quality?.evidence &&
    !!logistics?.evidence && !!freight?.lane &&
    normalizeExact(offer?.supportedSpecification) !== "" &&
    Array.isArray(offer?.destinationCoverage) &&
    Array.isArray(quality?.supportedSpecifications) &&
    Array.isArray(logistics?.destinationCoverage) &&
    !!offer?.coverageEvidence?.specification && !!offer?.coverageEvidence?.destination &&
    !!quality?.coverageEvidence?.specification && !!quality?.coverageEvidence?.destination &&
    !!logistics?.coverageEvidence?.destination &&
    !!freight?.coverageEvidence &&
    finiteNonNegative(freight?.rate) &&
    !!freight?.lane;
  const landed = gates.price && finiteNonNegative(freight?.rate)
    ? offer.unitPrice * mandate.quantity + freight.rate : null;
  const pass = Object.values(gates).every(Boolean);
  return {gates, pass, landed, freight: freight || null};
}
export function assessAll({offers, mandate, quality, logistics, deliveryWindowDays, asOf = new Date()}) {
  return (Array.isArray(offers) ? offers : []).map(offer => {
    const freight = logistics?.bySupplier?.[offer?.supplierKey];
    return {...offer, ...assessOffer({offer,mandate,quality,logistics,freight,deliveryWindowDays,asOf})};
  });
}

/**
 * Deterministic allocation guard addressing P12 MOQ, max-order ceiling, budget cap,
 * and consent/revocation isolation across multi-peer recommendations.
 */
export function validateAllocationPlan({allocations, offers, mandate, consentReceipts = {}, logistics = null}) {
  const violations = [];
  if (!Array.isArray(allocations) || !allocations.length) {
    return {valid: false, totalQuantity: 0, totalLanded: null, violations: [{code: "EMPTY_ALLOCATION", detail: "At least one authorized supplier allocation is required."}]};
  }
  const offerByKey = new Map((Array.isArray(offers) ? offers : []).map(o => [o.supplierKey, o]));
  let totalQuantity = 0;
  let totalLanded = 0;
  const seen = new Set();

  for (const item of allocations) {
    const key = item?.supplierKey;
    const qty = item?.quantity;
    if (!key || typeof key !== "string") {
      violations.push({code: "INVALID_SUPPLIER_KEY", detail: "Allocation missing supplierKey."});
      continue;
    }
    if (seen.has(key)) {
      violations.push({code: "DUPLICATE_SUPPLIER", supplierKey: key, detail: `Duplicate allocation entry for ${key}.`});
      continue;
    }
    seen.add(key);
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty <= 0) {
      violations.push({code: "INVALID_QUANTITY", supplierKey: key, detail: `Quantity for ${key} must be a positive integer.`});
      continue;
    }
    const receipt = consentReceipts[key];
    if (!receipt || receipt.status !== "approved" || receipt.revoked === true) {
      violations.push({code: "UNAUTHORIZED_OR_DECLINED_PEER", supplierKey: key, detail: `Peer ${key} was not approved or consent was revoked.`});
      continue;
    }
    const offer = offerByKey.get(key);
    if (!offer) {
      violations.push({code: "UNKNOWN_OFFER", supplierKey: key, detail: `No verified quote for ${key}.`});
      continue;
    }
    if (positiveInt(offer.moq) && qty < offer.moq) {
      violations.push({code: "BELOW_MOQ", supplierKey: key, detail: `Allocated ${qty} pcs to ${key}, below signed MOQ ${offer.moq} pcs.`});
    }
    const ceiling = Number.isInteger(offer.maxOrderQuantity)
      ? Math.min(offer.available ?? offer.maxOrderQuantity, offer.maxOrderQuantity)
      : offer.available;
    if (Number.isInteger(ceiling) && qty > ceiling) {
      violations.push({code: "ABOVE_MAX_QUANTITY", supplierKey: key, detail: `Allocated ${qty} pcs to ${key}, exceeding ceiling ${ceiling} pcs.`});
    }
    if (finiteNonNegative(offer.unitPrice)) {
      const freightRate = logistics?.bySupplier?.[key]?.rate ?? 0;
      totalLanded += qty * offer.unitPrice + (finiteNonNegative(freightRate) ? freightRate : 0);
    }
    totalQuantity += qty;
  }

  if (positiveInt(mandate?.quantity) && totalQuantity !== mandate.quantity) {
    violations.push({code: "QUANTITY_TOTAL_MISMATCH", detail: `Total allocated ${totalQuantity} pcs does not equal required ${mandate.quantity} pcs.`});
  }
  if (finiteNonNegative(mandate?.maxTotalBudget) && totalLanded > mandate.maxTotalBudget) {
    violations.push({code: "BUDGET_EXCEEDED", detail: `Total landed cost ${totalLanded} exceeds mandate budget ${mandate.maxTotalBudget}.`});
  }
  return {valid: violations.length === 0, totalQuantity, totalLanded, violations};
}
