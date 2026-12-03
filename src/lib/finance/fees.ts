import type { ComputedCharge, FeesBreakdown, LoanCharge, LoanProfile } from './types';

export function computeSingleCharge(
  charge: LoanCharge,
  outstandingPrincipal: number,
  sanctionedAmount: number
): ComputedCharge {
  if (!charge.enabled) {
    return { charge, baseAmount: 0, gstAmount: 0, totalAmount: 0 };
  }

  let raw = 0;
  switch (charge.basis) {
    case 'fixed':
      raw = charge.value;
      break;
    case 'pct_outstanding':
      raw = ((charge.customBase ?? outstandingPrincipal) * charge.value) / 100;
      break;
    case 'pct_sanctioned':
      raw = ((charge.customBase ?? sanctionedAmount) * charge.value) / 100;
      break;
    case 'custom':
      raw = ((charge.customBase ?? outstandingPrincipal) * charge.value) / 100;
      break;
  }

  if (charge.minCharge !== undefined && charge.minCharge > 0) {
    raw = Math.max(raw, charge.minCharge);
  }
  if (charge.maxCharge !== undefined && charge.maxCharge > 0) {
    raw = Math.min(raw, charge.maxCharge);
  }

  const gstAmount = (raw * (charge.gstRate || 0)) / 100;
  const totalAmount = raw + gstAmount;

  return {
    charge,
    baseAmount: Math.max(0, raw),
    gstAmount: Math.max(0, gstAmount),
    totalAmount: Math.max(0, totalAmount),
  };
}

export function calculateFeesBreakdown(
  charges: LoanCharge[],
  loans: LoanProfile[],
  overrideFeeMode?: 'upfront' | 'financed' | 'mixed'
): FeesBreakdown {
  const totalOutstanding = loans.reduce((s, l) => s + l.outstandingPrincipal, 0);
  const totalSanctioned = loans.reduce((s, l) => s + l.originalAmount, 0);

  const items: ComputedCharge[] = [];
  let totalUpfront = 0;
  let totalFinanced = 0;
  let totalRecurringAnnual = 0;
  let totalRecurringMonthly = 0;
  let totalOneTime = 0;
  let totalGst = 0;
  const byPayerGroup = {
    lenderFees: 0,
    governmentFees: 0,
    existingExitFees: 0,
    otherExpenses: 0,
  };

  for (const ch of charges) {
    if (!ch.enabled) continue;
    let outBase = totalOutstanding;
    let sancBase = totalSanctioned;
    if (ch.applicableLoanId && ch.applicableLoanId !== 'all') {
      const target = loans.find((l) => l.id === ch.applicableLoanId);
      if (!target) continue;
      outBase = target.outstandingPrincipal;
      sancBase = target.originalAmount;
    }

    const computed = computeSingleCharge(ch, outBase, sancBase);
    items.push(computed);
    totalGst += computed.gstAmount;

    const group =
      ch.payerGroup ||
      (ch.category === 'stamp_duty' || ch.category === 'registration'
        ? 'government_fee'
        : ch.category === 'foreclosure' || ch.category === 'documentation'
        ? 'existing_exit_fee'
        : ch.category === 'processing' ||
          ch.category === 'origination' ||
          ch.category === 'legal_valuation'
        ? 'lender_fee'
        : 'other_expense');

    if (group === 'lender_fee') byPayerGroup.lenderFees += computed.totalAmount;
    else if (group === 'government_fee')
      byPayerGroup.governmentFees += computed.totalAmount;
    else if (group === 'existing_exit_fee')
      byPayerGroup.existingExitFees += computed.totalAmount;
    else byPayerGroup.otherExpenses += computed.totalAmount;

    if (ch.frequency === 'recurring_annual') {
      totalRecurringAnnual += computed.totalAmount;
    } else if (ch.frequency === 'recurring_monthly') {
      totalRecurringMonthly += computed.totalAmount;
    } else {
      totalOneTime += computed.totalAmount;
      const mode =
        overrideFeeMode === 'upfront'
          ? 'upfront'
          : overrideFeeMode === 'financed'
          ? 'financed'
          : ch.paidMode;
      if (mode === 'financed') {
        totalFinanced += computed.totalAmount;
      } else {
        totalUpfront += computed.totalAmount;
      }
    }
  }

  return {
    items,
    totalUpfront,
    totalFinanced,
    totalRecurringAnnual,
    totalRecurringMonthly,
    totalOneTime,
    totalGst,
    byPayerGroup,
  };
}
