import {
  calculateEMI,
  calculateNPV,
  calculateRequiredTenure,
  generateAmortisationSchedule,
} from './core';
import { calculateFeesBreakdown } from './fees';
import { addMonthsToDate } from './formatters';
import type {
  AmortisationRow,
  LoanCharge,
  LoanProfile,
  ProposedLoanOffer,
  RefinanceStrategy,
  RefinancingResult,
} from './types';

function combineSchedules(schedules: AmortisationRow[][]): AmortisationRow[] {
  const maxLen = Math.max(0, ...schedules.map((s) => s.length));
  const combined: AmortisationRow[] = [];
  let cumP = 0;
  let cumI = 0;

  for (let i = 0; i < maxLen; i++) {
    let opening = 0;
    let emi = 0;
    let principal = 0;
    let interest = 0;
    let prepay = 0;
    let charges = 0;
    let closing = 0;
    let weightedRateNum = 0;
    let date = '';
    let fy = '';

    for (const sch of schedules) {
      const row = sch[i];
      if (!row) continue;
      opening += row.openingBalance;
      emi += row.scheduledEmi;
      principal += row.principalComponent;
      interest += row.interestComponent;
      prepay += row.additionalPrepayment;
      charges += row.applicableCharges;
      closing += row.closingBalance;
      weightedRateNum += row.openingBalance * row.annualRate;
      if (!date) {
        date = row.date;
        fy = row.financialYear;
      }
    }

    cumP += principal + prepay;
    cumI += interest;

    combined.push({
      installmentNumber: i + 1,
      date,
      financialYear: fy,
      openingBalance: opening,
      annualRate: opening > 0 ? weightedRateNum / opening : 0,
      scheduledEmi: emi,
      principalComponent: principal,
      interestComponent: interest,
      additionalPrepayment: prepay,
      applicableCharges: charges,
      closingBalance: closing,
      cumulativePrincipal: cumP,
      cumulativeInterest: cumI,
    });
  }
  return combined;
}

export interface SimulateRefinancingParams {
  loans: LoanProfile[];
  selectedLoanIds: string[];
  offers: Record<string, ProposedLoanOffer>;
  charges: LoanCharge[];
  strategy: RefinanceStrategy;
  customEmi?: number;
  customTenureMonths?: number;
  discountRate?: number; // annual % for NPV
  feeMode?: 'upfront' | 'financed' | 'mixed';
  consolidatedOffer?: ProposedLoanOffer;
  startDate?: string;
}

export function simulateRefinancing(
  params: SimulateRefinancingParams
): RefinancingResult {
  const {
    loans,
    selectedLoanIds,
    offers,
    charges,
    strategy,
    customEmi,
    customTenureMonths,
    discountRate = 7.5,
    feeMode = 'mixed',
    consolidatedOffer,
    startDate = new Date().toISOString().slice(0, 7) + '-01',
  } = params;

  const activeLoans = loans.filter((l) => !l.isArchived);
  const selectedLoans = activeLoans.filter((l) => selectedLoanIds.includes(l.id));
  const unselectedLoans = activeLoans.filter((l) => !selectedLoanIds.includes(l.id));

  // Existing schedules for selected loans (or all if comparing portfolio)
  const targetLoans = selectedLoans.length > 0 ? selectedLoans : activeLoans;
  const existingSchedules = targetLoans.map((l) =>
    generateAmortisationSchedule({
      principal: l.outstandingPrincipal,
      annualRate: l.currentRate,
      tenureMonths: l.remainingTenureMonths,
      fixedEmi: l.currentEmi > 0 ? l.currentEmi : undefined,
      method: l.interestMethod,
      startDate,
    })
  );

  const existingCombined = combineSchedules(existingSchedules);
  const existingTotalPrincipal = targetLoans.reduce(
    (s, l) => s + l.outstandingPrincipal,
    0
  );
  const existingTotalEmi = targetLoans.reduce((s, l) => s + l.currentEmi, 0);
  const existingRemainingTenureMonths = existingCombined.length;
  const existingFutureInterest = existingCombined.reduce(
    (s, r) => s + r.interestComponent,
    0
  );
  const existingTotalOutflow = existingTotalPrincipal + existingFutureInterest;

  // Fee breakdown (only for target loans)
  const fees = calculateFeesBreakdown(charges, targetLoans, feeMode);
  const totalUpfrontCharges = fees.totalUpfront;
  const totalFinancedCharges = fees.totalFinanced;
  const totalRefinancingExpenses = totalUpfrontCharges + totalFinancedCharges;

  const proposedSchedules: AmortisationRow[][] = [];
  const perLoanComparison: RefinancingResult['perLoanComparison'] = [];

  if (strategy === 'consolidate_all' || (strategy === 'custom_emi' && consolidatedOffer) || (strategy === 'custom_tenure' && consolidatedOffer)) {
    const baseOffer = consolidatedOffer ||
      offers[targetLoans[0]?.id] || {
        loanId: 'consolidated',
        newLender: 'Proposed Lender',
        proposedRate: 8.0,
        proposedTenureMonths: Math.max(
          1,
          ...targetLoans.map((l) => l.remainingTenureMonths)
        ),
        rateType: 'floating' as const,
      };

    const totalPrincipal = existingTotalPrincipal + totalFinancedCharges;
    let tenure = baseOffer.proposedTenureMonths;
    let fixedEmi: number | undefined = undefined;

    if (strategy === 'custom_tenure' && customTenureMonths && customTenureMonths > 0) {
      tenure = customTenureMonths;
    } else if (strategy === 'custom_emi' && customEmi && customEmi > 0) {
      const req = calculateRequiredTenure(totalPrincipal, baseOffer.proposedRate, customEmi);
      tenure = req.months ?? 360;
      fixedEmi = customEmi;
    }

    const sch = generateAmortisationSchedule({
      principal: totalPrincipal,
      annualRate: baseOffer.proposedRate,
      tenureMonths: tenure,
      fixedEmi,
      startDate,
      recurringMonthlyCharge: fees.totalRecurringMonthly,
      recurringAnnualCharge: fees.totalRecurringAnnual,
    });
    proposedSchedules.push(sch);

    const propInterest = sch.reduce((s, r) => s + r.interestComponent, 0);
    for (const l of targetLoans) {
      const share = existingTotalPrincipal > 0 ? l.outstandingPrincipal / existingTotalPrincipal : 0;
      const lExSch = existingSchedules[targetLoans.indexOf(l)] || [];
      const lExInt = lExSch.reduce((s, r) => s + r.interestComponent, 0);
      const lPropInt = propInterest * share;
      const allocCharges = totalRefinancingExpenses * share;
      perLoanComparison.push({
        loanId: l.id,
        loanName: l.name,
        existingRate: l.currentRate,
        proposedRate: baseOffer.proposedRate,
        existingEmi: l.currentEmi,
        proposedEmi: (sch[0]?.scheduledEmi || 0) * share,
        existingInterest: lExInt,
        proposedInterest: lPropInt,
        grossSavings: lExInt - lPropInt,
        allocatedCharges: allocCharges,
        netSavings: lExInt - lPropInt - allocCharges,
      });
    }
  } else {
    // Per-loan refinancing
    for (let idx = 0; idx < targetLoans.length; idx++) {
      const l = targetLoans[idx];
      const offer = offers[l.id] || {
        loanId: l.id,
        newLender: 'Proposed Lender',
        proposedRate: Math.max(0, l.currentRate - 1),
        proposedTenureMonths: l.remainingTenureMonths,
        rateType: 'floating' as const,
      };

      const share =
        existingTotalPrincipal > 0
          ? l.outstandingPrincipal / existingTotalPrincipal
          : 1 / targetLoans.length;
      const financedShare = totalFinancedCharges * share;
      const upfrontShare = totalUpfrontCharges * share;
      const principalWithFees = l.outstandingPrincipal + financedShare;

      let rate = offer.proposedRate;
      if (strategy === 'internal_rate_reduction' && offer.internalRetentionRate !== undefined) {
        rate = offer.internalRetentionRate;
      }

      let tenure = offer.proposedTenureMonths || l.remainingTenureMonths;
      let fixedEmi: number | undefined = undefined;

      if (strategy === 'maintain_tenure_reduce_emi') {
        tenure = l.remainingTenureMonths;
      } else if (strategy === 'maintain_emi_reduce_tenure') {
        fixedEmi = l.currentEmi;
        const req = calculateRequiredTenure(principalWithFees, rate, fixedEmi);
        tenure = req.months ?? l.remainingTenureMonths;
      } else if (strategy === 'custom_tenure' && customTenureMonths) {
        tenure = customTenureMonths;
      } else if (strategy === 'custom_emi' && customEmi) {
        fixedEmi = customEmi * share;
        const req = calculateRequiredTenure(principalWithFees, rate, fixedEmi);
        tenure = req.months ?? l.remainingTenureMonths;
      }

      const rateResets: Record<number, number> = {};
      let startRate = rate;
      if (offer.promoRate !== undefined && offer.promoDurationMonths && offer.promoDurationMonths > 0) {
        startRate = offer.promoRate;
        rateResets[offer.promoDurationMonths + 1] = rate;
      }

      const sch = generateAmortisationSchedule({
        principal: principalWithFees,
        annualRate: startRate,
        tenureMonths: tenure,
        fixedEmi,
        startDate,
        rateResets,
        recurringMonthlyCharge: fees.totalRecurringMonthly * share,
        recurringAnnualCharge: fees.totalRecurringAnnual * share,
      });

      proposedSchedules.push(sch);

      const exSch = existingSchedules[idx] || [];
      const exInt = exSch.reduce((s, r) => s + r.interestComponent, 0);
      const propInt = sch.reduce((s, r) => s + r.interestComponent, 0);
      const allocCharges = financedShare + upfrontShare;

      perLoanComparison.push({
        loanId: l.id,
        loanName: l.name,
        existingRate: l.currentRate,
        proposedRate: rate,
        existingEmi: l.currentEmi,
        proposedEmi: sch[0]?.scheduledEmi || 0,
        existingInterest: exInt,
        proposedInterest: propInt,
        grossSavings: exInt - propInt,
        allocatedCharges: allocCharges,
        netSavings: exInt - propInt - allocCharges,
      });
    }
  }

  // Strategy G: Redirect freed-up EMI from refinanced loans to unselected loans (or highest-rate loan)
  // Note: We compute the direct savings on targetLoans above; if strategy === 'redirect_household_emi' and unselectedLoans exist,
  // the freed EMI accelerates unselected loans. For clarity, we keep targetLoans comparison clean and accurate.
  void unselectedLoans;

  const proposedCombined = combineSchedules(proposedSchedules);
  const proposedTotalEmi = proposedCombined[0]?.scheduledEmi || 0;
  const proposedTenureMonths = proposedCombined.length;
  const proposedFutureInterest = proposedCombined.reduce(
    (s, r) => s + r.interestComponent,
    0
  );

  // Total proposed outflow = Total EMIs + Prepayments + Recurring charges + Upfront charges
  // (Financed charges are ALREADY inside the proposed loan principal & EMIs, so we do NOT add totalFinancedCharges again — preventing double-counting!)
  const proposedEmisTotal = proposedCombined.reduce(
    (s, r) => s + r.scheduledEmi + r.additionalPrepayment + r.applicableCharges,
    0
  );
  const totalProposedOutflow = proposedEmisTotal + totalUpfrontCharges;

  const monthlyEmiSavings = existingTotalEmi - proposedTotalEmi;
  const monthsSaved = existingRemainingTenureMonths - proposedTenureMonths;
  const grossInterestSavings = existingFutureInterest - proposedFutureInterest;
  const netLifetimeSavings = existingTotalOutflow - totalProposedOutflow;

  // Cash flow difference array for NPV and economic break-even
  // Positive cash flow = savings (existing outflow - proposed outflow)
  const maxMonths = Math.max(existingCombined.length, proposedCombined.length);
  const savingsCashFlows: number[] = [-totalUpfrontCharges];
  let cumDiscounted = -totalUpfrontCharges;
  let economicBreakEvenMonths: number | null = totalUpfrontCharges === 0 ? 0 : null;
  const monthlyDiscRate = discountRate / 1200;

  for (let i = 0; i < maxMonths; i++) {
    const exOut = existingCombined[i]
      ? existingCombined[i].scheduledEmi +
        existingCombined[i].additionalPrepayment +
        existingCombined[i].applicableCharges
      : 0;
    const propOut = proposedCombined[i]
      ? proposedCombined[i].scheduledEmi +
        proposedCombined[i].additionalPrepayment +
        proposedCombined[i].applicableCharges
      : 0;
    const diff = exOut - propOut;
    savingsCashFlows.push(diff);

    cumDiscounted += diff / Math.pow(1 + monthlyDiscRate, i + 1);
    if (economicBreakEvenMonths === null && cumDiscounted >= 0) {
      economicBreakEvenMonths = i + 1;
    }
  }

  const npvSavings = calculateNPV(savingsCashFlows, discountRate);

  const simplePaybackMonths =
    monthlyEmiSavings > 0 && totalRefinancingExpenses > 0
      ? Math.ceil(totalRefinancingExpenses / monthlyEmiSavings)
      : totalRefinancingExpenses === 0
      ? 0
      : null;

  // Additional collateral exposure: unsecured loans converted to secured
  const additionalCollateralExposure =
    strategy === 'consolidate_all'
      ? targetLoans
          .filter((l) => !l.isSecured)
          .reduce((s, l) => s + l.outstandingPrincipal, 0)
      : 0;

  return {
    existingTotalPrincipal,
    existingTotalEmi,
    existingRemainingTenureMonths,
    existingFutureInterest,
    existingTotalOutflow,
    proposedPrincipalWithFinancedFees: existingTotalPrincipal + totalFinancedCharges,
    proposedTotalEmi,
    proposedTenureMonths,
    proposedFutureInterest,
    totalUpfrontCharges,
    totalFinancedCharges,
    totalRefinancingExpenses,
    monthlyEmiSavings,
    monthsSaved,
    grossInterestSavings,
    netLifetimeSavings,
    npvSavings,
    totalProposedOutflow,
    simplePaybackMonths,
    economicBreakEvenMonths,
    existingDebtFreeDate: addMonthsToDate(startDate, existingRemainingTenureMonths),
    proposedDebtFreeDate: addMonthsToDate(startDate, proposedTenureMonths),
    additionalCollateralExposure,
    existingSchedule: existingCombined,
    proposedSchedule: proposedCombined,
    perLoanComparison,
  };
}
