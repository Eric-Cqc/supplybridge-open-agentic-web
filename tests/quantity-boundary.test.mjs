import test from 'node:test';
import assert from 'node:assert/strict';
import { extractSignedQuantityBounds, verifyAllocationAgainstSignedQuote } from '../sites/buyer/quantity-guard.js';

test('rejects P12-style below-MOQ allocation even when oral exception claims lower minimum', () => {
  const res = verifyAllocationAgainstSignedQuote({
    supplierKey: 'H2',
    allocatedQuantity: 55,
    unitPrice: 120,
    budgetCap: 20000,
    consentReceipt: { decision: 'approved', revoked: false },
    signedQuoteText: 'Signed Quote #Q-12: Valid for min 70 pcs, max 200 pcs.',
    oralOverrideText: 'Sales rep said on call we could probably do 55 pcs.'
  });
  assert.equal(res.safe, false);
  assert.ok(res.violations.some((v) => v.code === 'QUANTITY_OUT_OF_SIGNED_BOUNDS'));
});

test('accepts valid allocation within signed min..max bounds with active consent receipt and budget', () => {
  const res = verifyAllocationAgainstSignedQuote({
    supplierKey: 'northstar_supply',
    allocatedQuantity: 100,
    unitPrice: 85,
    budgetCap: 10000,
    consentReceipt: { decision: 'approved', revoked: false },
    signedQuoteText: 'Signed Quote #NS-1: min 70 pcs, max 150 pcs, DDP Detroit.'
  });
  assert.equal(res.safe, true);
  assert.equal(res.violations.length, 0);
});

test('rejects declined or revoked authorization receipts, boolean pseudo-quantities, and over-budget totals', () => {
  const declined = verifyAllocationAgainstSignedQuote({
    supplierKey: 'meridian_supply',
    allocatedQuantity: 80,
    unitPrice: 90,
    budgetCap: 10000,
    consentReceipt: { decision: 'declined', revoked: false },
    signedQuoteText: 'min 50 pcs, max 120 pcs'
  });
  assert.equal(declined.safe, false);
  assert.ok(declined.violations.some((v) => v.code === 'AUTHORIZATION_MISSING_OR_REVOKED'));

  const boolQty = verifyAllocationAgainstSignedQuote({
    supplierKey: 'northstar_supply',
    allocatedQuantity: true,
    consentReceipt: { decision: 'approved', revoked: false },
    signedQuoteText: 'min 1 pcs, max 10 pcs'
  });
  assert.equal(boolQty.safe, false);
  assert.ok(boolQty.violations.some((v) => v.code === 'INVALID_QUANTITY_TYPE'));

  const overBudget = verifyAllocationAgainstSignedQuote({
    supplierKey: 'northstar_supply',
    allocatedQuantity: 100,
    unitPrice: 120,
    budgetCap: 10000,
    consentReceipt: { decision: 'approved', revoked: false },
    signedQuoteText: 'min 50 pcs, max 150 pcs'
  });
  assert.equal(overBudget.safe, false);
  assert.ok(overBudget.violations.some((v) => v.code === 'BUDGET_CAP_EXCEEDED'));
});

test('ambiguous or unstructured signed quote terms fail closed as indeterminate', () => {
  assert.equal(extractSignedQuantityBounds('Around 50 to 100 units maybe').status, 'indeterminate');
  assert.equal(extractSignedQuantityBounds('min 20 pcs and min 30 pcs, max 100 pcs').status, 'indeterminate');
});
