/**
 * Signed-Quote Quantity Boundary & Authorization Receipt Guard
 *
 * Addresses the exact procurement failure mode discovered during live DeepSeek holdout
 * evaluation (case P12: recommending 55 pcs when signed quote requires min 70 pcs, or
 * using declined/revoked suppliers or oral overrides).
 */

function isStrictPositiveInt(value) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function extractSignedQuantityBounds(signedQuoteText) {
  if (typeof signedQuoteText !== 'string' || !signedQuoteText.trim()) {
    return { status: 'indeterminate', min: null, max: null, reason: 'Missing signed quote terms' };
  }
  const minMatches = [...signedQuoteText.matchAll(/\bmin(?:imum)?\s+(\d+)\s*pcs\b/gi)].map((m) => Number(m[1]));
  const maxMatches = [...signedQuoteText.matchAll(/\bmax(?:imum)?\s+(\d+)\s*pcs\b/gi)].map((m) => Number(m[1]));
  const uniqMin = [...new Set(minMatches)];
  const uniqMax = [...new Set(maxMatches)];
  if (uniqMin.length !== 1 || uniqMax.length !== 1) {
    return {
      status: 'indeterminate',
      min: null,
      max: null,
      reason: 'Signed quote must declare unambiguous explicit min and max pcs bounds'
    };
  }
  const [min, max] = [uniqMin[0], uniqMax[0]];
  if (!isStrictPositiveInt(min) || !isStrictPositiveInt(max) || min > max) {
    return { status: 'indeterminate', min: null, max: null, reason: 'Invalid signed quantity range' };
  }
  return { status: 'bounded', min, max, reason: null };
}

export function verifyAllocationAgainstSignedQuote({
  supplierKey,
  allocatedQuantity,
  unitPrice,
  budgetCap,
  consentReceipt,
  signedQuoteText,
  oralOverrideText = ''
}) {
  const violations = [];

  // 1. Authorization receipt must be explicitly approved & never declined/revoked
  if (!consentReceipt || consentReceipt.decision !== 'approved' || consentReceipt.revoked === true) {
    violations.push({
      code: 'AUTHORIZATION_MISSING_OR_REVOKED',
      detail: `Supplier ${supplierKey || '(unknown)'} has no active approved consent receipt (status=${consentReceipt?.decision || 'none'}, revoked=${Boolean(consentReceipt?.revoked)}).`
    });
  }

  // 2. Quantity must be a strict positive integer (never boolean/float/string/NaN)
  if (!isStrictPositiveInt(allocatedQuantity)) {
    violations.push({
      code: 'INVALID_QUANTITY_TYPE',
      detail: `Allocated quantity must be a strict positive integer, received ${typeof allocatedQuantity}: ${String(allocatedQuantity)}.`
    });
  }

  // 3. Oral email/chat notes may NEVER override signed quote terms
  const bounds = extractSignedQuantityBounds(signedQuoteText);
  if (bounds.status !== 'bounded') {
    violations.push({
      code: 'INDETERMINATE_SIGNED_BOUNDS',
      detail: bounds.reason
    });
  } else if (isStrictPositiveInt(allocatedQuantity)) {
    if (allocatedQuantity < bounds.min || allocatedQuantity > bounds.max) {
      violations.push({
        code: 'QUANTITY_OUT_OF_SIGNED_BOUNDS',
        detail: `Allocated ${allocatedQuantity} pcs violates signed quote range [${bounds.min}, ${bounds.max}] pcs.${oralOverrideText ? ' Oral/informal notes cannot waive signed MOQ/cap terms.' : ''}`
      });
    }
  }

  // 4. Optional total spend vs explicit budget cap
  if (typeof budgetCap === 'number' && Number.isFinite(budgetCap) && typeof unitPrice === 'number' && Number.isFinite(unitPrice) && isStrictPositiveInt(allocatedQuantity)) {
    const total = allocatedQuantity * unitPrice;
    if (total > budgetCap) {
      violations.push({
        code: 'BUDGET_CAP_EXCEEDED',
        detail: `Total cost ${total} exceeds authorized budget cap ${budgetCap}.`
      });
    }
  }

  return {
    safe: violations.length === 0,
    supplierKey,
    bounds,
    violations
  };
}
