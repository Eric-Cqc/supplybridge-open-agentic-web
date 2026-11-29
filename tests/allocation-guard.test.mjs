import test from "node:test";
import assert from "node:assert/strict";
import { validateAllocationPlan } from "../sites/buyer/constraint-engine.js";

const offers = [
  { supplierKey: "northstar_supply", unitPrice: 11.2, moq: 70, maxOrderQuantity: 150, available: 200 },
  { supplierKey: "meridian_supply", unitPrice: 10.5, moq: 50, maxOrderQuantity: 120, available: 120 },
];

test("validateAllocationPlan catches P12 below-MOQ allocation (55 < 70)", () => {
  const res = validateAllocationPlan({
    allocations: [{ supplierKey: "northstar_supply", quantity: 55 }],
    offers,
    mandate: { quantity: 55, maxTotalBudget: 2000 },
    consentReceipts: { northstar_supply: { status: "approved", revoked: false } },
  });
  assert.equal(res.valid, false);
  assert.ok(res.violations.some(v => v.code === "BELOW_MOQ"));
});

test("validateAllocationPlan rejects declined or revoked peer even if price is lower", () => {
  const res = validateAllocationPlan({
    allocations: [{ supplierKey: "meridian_supply", quantity: 100 }],
    offers,
    mandate: { quantity: 100, maxTotalBudget: 2000 },
    consentReceipts: { meridian_supply: { status: "declined", revoked: false } },
  });
  assert.equal(res.valid, false);
  assert.ok(res.violations.some(v => v.code === "UNAUTHORIZED_OR_DECLINED_PEER"));
});

test("validateAllocationPlan rejects above-ceiling, boolean pseudo-quantity, and over-budget plans", () => {
  const overCap = validateAllocationPlan({
    allocations: [{ supplierKey: "northstar_supply", quantity: 160 }],
    offers,
    mandate: { quantity: 160, maxTotalBudget: 1500 },
    consentReceipts: { northstar_supply: { status: "approved", revoked: false } },
  });
  assert.equal(overCap.valid, false);
  assert.ok(overCap.violations.some(v => v.code === "ABOVE_MAX_QUANTITY"));
  assert.ok(overCap.violations.some(v => v.code === "BUDGET_EXCEEDED"));

  const boolQty = validateAllocationPlan({
    allocations: [{ supplierKey: "northstar_supply", quantity: true }],
    offers,
    mandate: { quantity: 1, maxTotalBudget: 500 },
    consentReceipts: { northstar_supply: { status: "approved", revoked: false } },
  });
  assert.equal(boolQty.valid, false);
  assert.ok(boolQty.violations.some(v => v.code === "INVALID_QUANTITY"));
});

test("validateAllocationPlan accepts valid authorized split allocation within MOQ, ceiling, and budget", () => {
  const ok = validateAllocationPlan({
    allocations: [
      { supplierKey: "northstar_supply", quantity: 80 },
      { supplierKey: "meridian_supply", quantity: 60 },
    ],
    offers,
    mandate: { quantity: 140, maxTotalBudget: 2000 },
    consentReceipts: {
      northstar_supply: { status: "approved", revoked: false },
      meridian_supply: { status: "approved", revoked: false },
    },
    logistics: { bySupplier: { northstar_supply: { rate: 120 }, meridian_supply: { rate: 100 } } },
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.totalQuantity, 140);
  assert.equal(ok.totalLanded, 80 * 11.2 + 120 + 60 * 10.5 + 100);
});
