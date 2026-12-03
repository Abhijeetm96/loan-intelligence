import Decimal from 'decimal.js';
import type {
  AmortisationRow,
  InterestMethod,
  YearlyAmortisationSummary,
} from './types';
import { addMonthsToDate, getIndianFinancialYear } from './formatters';

Decimal.set({ precision: 24, rounding: Decimal.ROUND_HALF_UP });

export function safeNum(val: number | Decimal, fallback = 0): number {
  const n = val instanceof Decimal ? val.toNumber() : val;
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Standard EMI calculation:
 * Reducing balance: EMI = P * r * (1+r)^n / ((1+r)^n - 1), where r = annualRate / 1200
 * Flat rate: EMI = (P + P * (annualRate/100) * (n/12)) / n
 */
export function calculateEMI(
  principal: number,
  annualRate: number,
  tenureMonths: number,
  method: InterestMethod = 'reducing'
): number {
  if (!Number.isFinite(principal) || principal <= 0) return 0;
  if (!Number.isFinite(tenureMonths) || tenureMonths <= 0) return 0;
  if (!Number.isFinite(annualRate) || annualRate < 0) return 0;

  const P = new Decimal(principal);
  const n = Math.round(tenureMonths);
  if (n <= 0) return 0;

  if (annualRate === 0) {
    return safeNum(P.div(n));
  }

  if (method === 'flat') {
    const totalInterest = P.mul(annualRate).div(100).mul(n).div(12);
    return safeNum(P.plus(totalInterest).div(n));
  }

  const r = new Decimal(annualRate).div(1200);
  const onePlusR = r.plus(1);
  const pow = onePlusR.pow(n);
  const denom = pow.minus(1);
  if (denom.isZero()) return safeNum(P.div(n));
  const emi = P.mul(r).mul(pow).div(denom);
  return safeNum(emi);
}

/**
 * Calculate eligible loan principal given EMI, annual rate, and tenure.
 */
export function calculateEligiblePrincipal(
  emi: number,
  annualRate: number,
  tenureMonths: number,
  method: InterestMethod = 'reducing'
): number {
  if (!Number.isFinite(emi) || emi <= 0) return 0;
  if (!Number.isFinite(tenureMonths) || tenureMonths <= 0) return 0;
  if (!Number.isFinite(annualRate) || annualRate < 0) return 0;

  const E = new Decimal(emi);
  const n = Math.round(tenureMonths);
  if (n <= 0) return 0;

  if (annualRate === 0) {
    return safeNum(E.mul(n));
  }

  if (method === 'flat') {
    const factor = new Decimal(1).plus(new Decimal(annualRate).div(100).mul(n).div(12));
    return safeNum(E.mul(n).div(factor));
  }

  const r = new Decimal(annualRate).div(1200);
  const pow = r.plus(1).pow(n);
  const P = E.mul(pow.minus(1)).div(r.mul(pow));
  return safeNum(P);
}

/**
 * Calculate required tenure in months given principal, annual rate, and EMI.
 * Returns { months, negativeAmortisation }.
 */
export function calculateRequiredTenure(
  principal: number,
  annualRate: number,
  emi: number,
  method: InterestMethod = 'reducing'
): { months: number | null; negativeAmortisation: boolean } {
  if (!Number.isFinite(principal) || principal <= 0) {
    return { months: 0, negativeAmortisation: false };
  }
  if (!Number.isFinite(emi) || emi <= 0) {
    return { months: null, negativeAmortisation: true };
  }
  if (annualRate <= 0) {
    return { months: Math.ceil(principal / emi), negativeAmortisation: false };
  }

  if (method === 'flat') {
    // E * n = P * (1 + R*n/1200) => n * (E - P*R/1200) = P
    const monthlyInterest = (principal * annualRate) / 1200;
    if (emi <= monthlyInterest) {
      return { months: null, negativeAmortisation: true };
    }
    return { months: Math.ceil(principal / (emi - monthlyInterest)), negativeAmortisation: false };
  }

  const r = annualRate / 1200;
  const monthlyInterest = principal * r;
  if (emi <= monthlyInterest + 1e-9) {
    return { months: null, negativeAmortisation: true };
  }

  const ratio = emi / (emi - monthlyInterest);
  const n = Math.log(ratio) / Math.log(1 + r);
  if (!Number.isFinite(n) || n <= 0) {
    return { months: null, negativeAmortisation: true };
  }
  return { months: Math.ceil(n), negativeAmortisation: false };
}

/**
 * Solve for implied annual interest rate (%) using bisection + Newton refinement.
 * Returns null if non-converging or invalid (e.g. EMI * n < principal).
 */
export function calculateImpliedRate(
  principal: number,
  emi: number,
  tenureMonths: number,
  method: InterestMethod = 'reducing'
): number | null {
  if (principal <= 0 || emi <= 0 || tenureMonths <= 0) return null;
  const n = Math.round(tenureMonths);
  const totalRepay = emi * n;
  if (totalRepay < principal - 1e-6) return null;
  if (Math.abs(totalRepay - principal) < 1e-6) return 0;

  if (method === 'flat') {
    const totalInterest = totalRepay - principal;
    const rate = (totalInterest / (principal * (n / 12))) * 100;
    return Number.isFinite(rate) ? rate : null;
  }

  let low = 0;
  let high = 100; // 100% p.a. upper bound
  if (calculateEMI(principal, high, n, 'reducing') < emi) {
    high = 500;
    if (calculateEMI(principal, high, n, 'reducing') < emi) return null;
  }

  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2;
    const est = calculateEMI(principal, mid, n, 'reducing');
    if (Math.abs(est - emi) < 1e-6) return mid;
    if (est < emi) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return (low + high) / 2;
}

/**
 * Calculate outstanding principal after `emisPaid` instalments.
 */
export function calculateOutstandingBalance(
  principal: number,
  annualRate: number,
  tenureMonths: number,
  emisPaid: number,
  method: InterestMethod = 'reducing'
): number {
  if (principal <= 0 || tenureMonths <= 0) return 0;
  const k = Math.max(0, Math.min(Math.round(emisPaid), Math.round(tenureMonths)));
  if (k === 0) return principal;
  if (k >= Math.round(tenureMonths)) return 0;

  if (annualRate <= 0) {
    return safeNum(new Decimal(principal).mul(tenureMonths - k).div(tenureMonths));
  }

  if (method === 'flat') {
    const remainingPrincipal = new Decimal(principal).mul(tenureMonths - k).div(tenureMonths);
    return safeNum(remainingPrincipal);
  }

  const P = new Decimal(principal);
  const r = new Decimal(annualRate).div(1200);
  const n = Math.round(tenureMonths);
  const powN = r.plus(1).pow(n);
  const powK = r.plus(1).pow(k);
  const bal = P.mul(powN.minus(powK)).div(powN.minus(1));
  return Math.max(0, safeNum(bal));
}

export interface ScheduleOptions {
  principal: number;
  annualRate: number;
  tenureMonths: number;
  startDate?: string; // YYYY-MM-DD
  method?: InterestMethod;
  fixedEmi?: number;
  moratoriumMonths?: number;
  prepayments?: Record<number, number>; // 1-indexed installment -> extra payment
  rateResets?: Record<number, number>; // 1-indexed installment -> new annual rate
  recurringMonthlyCharge?: number;
  recurringAnnualCharge?: number;
  maxMonthsCap?: number;
  recalcEmiOnPrepayment?: boolean;
}

/**
 * Generate complete monthly amortisation schedule with Decimal.js precision.
 * Adjusts final EMI to avoid negative closing balance.
 */
export function generateAmortisationSchedule(opts: ScheduleOptions): AmortisationRow[] {
  const {
    principal,
    annualRate,
    tenureMonths,
    startDate = new Date().toISOString().slice(0, 10),
    method = 'reducing',
    fixedEmi,
    moratoriumMonths = 0,
    prepayments = {},
    rateResets = {},
    recurringMonthlyCharge = 0,
    recurringAnnualCharge = 0,
    maxMonthsCap = 600,
    recalcEmiOnPrepayment = false,
  } = opts;

  if (!Number.isFinite(principal) || principal <= 0 || tenureMonths <= 0) return [];

  const rows: AmortisationRow[] = [];
  let balance = new Decimal(principal);
  let currentRate = Math.max(0, annualRate);
  let currentEmi =
    fixedEmi !== undefined && fixedEmi > 0
      ? new Decimal(fixedEmi)
      : new Decimal(calculateEMI(principal, currentRate, tenureMonths, method));

  let cumPrincipal = new Decimal(0);
  let cumInterest = new Decimal(0);

  const flatMonthlyInterest =
    method === 'flat'
      ? new Decimal(principal).mul(currentRate).div(1200)
      : new Decimal(0);

  const totalMax = Math.min(maxMonthsCap, Math.max(Math.round(tenureMonths) + 120, 600));

  for (let m = 1; m <= totalMax; m++) {
    if (balance.lte(0.005)) break;

    if (rateResets[m] !== undefined && Number.isFinite(rateResets[m])) {
      currentRate = Math.max(0, rateResets[m]);
      if (fixedEmi === undefined && method === 'reducing') {
        const remMonths = Math.max(1, Math.round(tenureMonths) - m + 1);
        currentEmi = new Decimal(
          calculateEMI(balance.toNumber(), currentRate, remMonths, 'reducing')
        );
      }
    }

    const monthDate = addMonthsToDate(startDate, m - 1);
    const fy = getIndianFinancialYear(monthDate);
    const opening = balance;

    const r = new Decimal(currentRate).div(1200);
    const interest =
      method === 'flat' ? flatMonthlyInterest : opening.mul(r);

    let scheduledEmi = currentEmi;
    let principalPart = new Decimal(0);
    let negAmort = false;

    if (m <= moratoriumMonths) {
      // Interest-only or accrued during moratorium; here we capitalize unpaid interest if EMI is 0
      scheduledEmi = new Decimal(0);
      principalPart = new Decimal(0);
      balance = opening.plus(interest);
      cumInterest = cumInterest.plus(interest);
    } else {
      if (scheduledEmi.lte(interest) && currentRate > 0) {
        // Negative amortisation: EMI doesn't cover interest
        negAmort = true;
        principalPart = scheduledEmi.minus(interest); // negative
        balance = opening.minus(principalPart);
        cumInterest = cumInterest.plus(interest);
      } else {
        principalPart = scheduledEmi.minus(interest);
        if (principalPart.gt(opening)) {
          principalPart = opening;
          scheduledEmi = opening.plus(interest);
        }
        balance = opening.minus(principalPart);
        cumPrincipal = cumPrincipal.plus(principalPart);
        cumInterest = cumInterest.plus(interest);
      }
    }

    let extra = new Decimal(Math.max(0, prepayments[m] || 0));
    if (extra.gt(balance)) {
      extra = balance;
    }
    if (extra.gt(0)) {
      balance = balance.minus(extra);
      cumPrincipal = cumPrincipal.plus(extra);
      if (recalcEmiOnPrepayment && balance.gt(0.01) && m < tenureMonths) {
        const rem = Math.max(1, Math.round(tenureMonths) - m);
        currentEmi = new Decimal(
          calculateEMI(balance.toNumber(), currentRate, rem, method)
        );
      }
    }

    const charges =
      recurringMonthlyCharge + (m % 12 === 1 && m > 1 ? recurringAnnualCharge : 0);

    // Final snap to 0 if negligible rounding dust remains
    if (balance.abs().lt(0.01)) {
      balance = new Decimal(0);
    }

    rows.push({
      installmentNumber: m,
      date: monthDate,
      financialYear: fy,
      openingBalance: safeNum(opening),
      annualRate: currentRate,
      scheduledEmi: safeNum(scheduledEmi),
      principalComponent: safeNum(principalPart),
      interestComponent: safeNum(interest),
      additionalPrepayment: safeNum(extra),
      applicableCharges: charges,
      closingBalance: safeNum(balance),
      cumulativePrincipal: safeNum(cumPrincipal),
      cumulativeInterest: safeNum(cumInterest),
      negativeAmortisation: negAmort,
    });

    if (negAmort && m >= Math.max(tenureMonths, 360)) {
      // Prevent infinite negative amortisation loop
      break;
    }
  }

  return rows;
}

export function summarizeYearlySchedule(
  rows: AmortisationRow[]
): YearlyAmortisationSummary[] {
  const map = new Map<string, YearlyAmortisationSummary>();
  for (const row of rows) {
    const existing = map.get(row.financialYear);
    if (!existing) {
      map.set(row.financialYear, {
        financialYear: row.financialYear,
        openingBalance: row.openingBalance,
        totalEmi: row.scheduledEmi,
        totalPrincipal: row.principalComponent,
        totalInterest: row.interestComponent,
        totalPrepayment: row.additionalPrepayment,
        totalCharges: row.applicableCharges,
        closingBalance: row.closingBalance,
        rows: [row],
      });
    } else {
      existing.totalEmi += row.scheduledEmi;
      existing.totalPrincipal += row.principalComponent;
      existing.totalInterest += row.interestComponent;
      existing.totalPrepayment += row.additionalPrepayment;
      existing.totalCharges += row.applicableCharges;
      existing.closingBalance = row.closingBalance;
      existing.rows.push(row);
    }
  }
  return Array.from(map.values());
}

/**
 * Calculate Net Present Value of monthly cash flows given an annual discount rate (%).
 * cashFlows[0] is t=0 (e.g. upfront fees), cashFlows[m] is month m.
 */
export function calculateNPV(
  monthlyCashFlows: number[],
  annualDiscountRatePercent: number
): number {
  if (monthlyCashFlows.length === 0) return 0;
  const r = annualDiscountRatePercent / 1200;
  let npv = new Decimal(0);
  for (let t = 0; t < monthlyCashFlows.length; t++) {
    const cf = monthlyCashFlows[t] || 0;
    if (cf === 0) continue;
    const disc = new Decimal(1 + r).pow(t);
    npv = npv.plus(new Decimal(cf).div(disc));
  }
  return safeNum(npv);
}

/**
 * Calculate annualized APR (%) from monthly cash flows where:
 * cf[0] = +netDisbursement (cash received by borrower)
 * cf[1..n] = -monthlyOutflow (EMI + recurring charges)
 */
export function calculateAPR(
  netDisbursement: number,
  monthlyOutflows: number[]
): number | null {
  if (netDisbursement <= 0 || monthlyOutflows.length === 0) return null;
  const totalOutflow = monthlyOutflows.reduce((a, b) => a + b, 0);
  if (totalOutflow < netDisbursement) return null;
  if (Math.abs(totalOutflow - netDisbursement) < 1e-4) return 0;

  const npvAtMonthlyRate = (mr: number): number => {
    let sum = netDisbursement;
    for (let t = 1; t <= monthlyOutflows.length; t++) {
      sum -= monthlyOutflows[t - 1] / Math.pow(1 + mr, t);
    }
    return sum;
  };

  let low = 0;
  let high = 0.5; // 600% annualized
  if (npvAtMonthlyRate(high) < 0) return null;

  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2;
    const val = npvAtMonthlyRate(mid);
    if (Math.abs(val) < 1e-4) {
      return mid * 12 * 100;
    }
    if (val > 0) {
      high = mid;
    } else {
      low = mid;
    }
  }
  return ((low + high) / 2) * 12 * 100;
}
