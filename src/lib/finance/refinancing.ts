import {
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
    let negAmort = false;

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
      if (row.negativeAmortisation) negAmort = true;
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
      negativeAmortisation: negAmort,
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
  const selectedLoans = activeLoans.filter((l) =>
    selectedLoanIds.includes(l.id)
  );
  const unselectedLoans = activeLoans.filter(
    (l) => !selectedLoanIds.includes(l.id)
  );

  // Never silently refinance all loans when none are selected
  if (selectedLoans.length === 0) {
    return {
      hasSelection: false,
      missingOfferLoanIds: [],
      collateralConvertedLoanIds: [],
      scheduleIncomplete: false,
      hasNegativeAmortisation: false,
      existingTotalPrincipal: 0,
      existingTotalEmi: 0,
      existingRemainingTenureMonths: 0,
      existingFutureInterest: 0,
      existingTotalOutflow: 0,
      proposedPrincipalWithFinancedFees: 0,
      proposedTotalEmi: 0,
      proposedTenureMonths: 0,
      proposedFutureInterest: 0,
      totalUpfrontCharges: 0,
      totalFinancedCharges: 0,
      totalRecurringCharges: 0,
      totalRefinancingExpenses: 0,
      monthlyEmiSavings: 0,
      monthsSaved: 0,
      grossInterestSavings: 0,
      redirectedExtraSavings: 0,
      netLifetimeSavings: 0,
      npvSavings: 0,
      totalProposedOutflow: 0,
      simplePaybackMonths: null,
      economicBreakEvenMonths: null,
      existingDebtFreeDate: '',
      proposedDebtFreeDate: '',
      additionalCollateralExposure: 0,
      existingSchedule: [],
      proposedSchedule: [],
      perLoanComparison: [],
    };
  }

  const targetLoans = selectedLoans;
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

  const proposedSchedules: AmortisationRow[][] = [];
  const perLoanComparison: RefinancingResult['perLoanComparison'] = [];
  const missingOfferLoanIds: string[] = [];
  const collateralConvertedLoanIds: string[] = [];
  let hasNegativeAmortisation = false;
  let scheduleIncomplete = false;

  if (
    strategy === 'consolidate_all' ||
    (strategy === 'custom_emi' && consolidatedOffer) ||
    (strategy === 'custom_tenure' && consolidatedOffer)
  ) {
    const firstOffer = offers[targetLoans[0]?.id];
    if (!consolidatedOffer && !firstOffer) {
      missingOfferLoanIds.push(...targetLoans.map((l) => l.id));
    }
    const baseOffer = consolidatedOffer ||
      firstOffer || {
        loanId: 'consolidated',
        newLender: 'Current Terms (No Offer)',
        proposedRate:
          existingTotalPrincipal > 0
            ? targetLoans.reduce(
                (s, l) => s + l.outstandingPrincipal * l.currentRate,
                0
              ) / existingTotalPrincipal
            : 8.5,
        proposedTenureMonths: Math.max(
          1,
          ...targetLoans.map((l) => l.remainingTenureMonths)
        ),
        rateType: 'floating' as const,
        isSecured: true,
      };

    const totalPrincipal = existingTotalPrincipal + totalFinancedCharges;
    let tenure = baseOffer.proposedTenureMonths;
    let fixedEmi: number | undefined = undefined;

    if (
      strategy === 'custom_tenure' &&
      customTenureMonths &&
      customTenureMonths > 0
    ) {
      tenure = customTenureMonths;
    } else if (strategy === 'custom_emi' && customEmi && customEmi > 0) {
      const req = calculateRequiredTenure(
        totalPrincipal,
        baseOffer.proposedRate,
        customEmi
      );
      if (req.negativeAmortisation) {
        hasNegativeAmortisation = true;
      }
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
    if (
      sch.some((r) => r.negativeAmortisation) ||
      (sch.length > 0 && sch[sch.length - 1].closingBalance > 1)
    ) {
      scheduleIncomplete = true;
      if (sch.some((r) => r.negativeAmortisation)) {
        hasNegativeAmortisation = true;
      }
    }
    proposedSchedules.push(sch);

    if (baseOffer.isSecured !== false) {
      for (const l of targetLoans) {
        if (!l.isSecured) collateralConvertedLoanIds.push(l.id);
      }
    }

    const propInterest = sch.reduce((s, r) => s + r.interestComponent, 0);
    const propRecurring = sch.reduce((s, r) => s + r.applicableCharges, 0);
    for (const l of targetLoans) {
      const share =
        existingTotalPrincipal > 0
          ? l.outstandingPrincipal / existingTotalPrincipal
          : 0;
      const lExSch = existingSchedules[targetLoans.indexOf(l)] || [];
      const lExInt = lExSch.reduce((s, r) => s + r.interestComponent, 0);
      const lPropInt = propInterest * share;
      const allocCharges =
        (totalUpfrontCharges + totalFinancedCharges + propRecurring) * share;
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
      const existingOffer = offers[l.id];
      if (!existingOffer) {
        missingOfferLoanIds.push(l.id);
      }
      // Do NOT silently invent a lower rate when offer is missing
      const offer: ProposedLoanOffer = existingOffer || {
        loanId: l.id,
        newLender: l.lender,
        proposedRate: l.currentRate,
        proposedTenureMonths: l.remainingTenureMonths,
        rateType: l.rateType,
        isSecured: l.isSecured,
      };

      const share =
        existingTotalPrincipal > 0
          ? l.outstandingPrincipal / existingTotalPrincipal
          : 1 / targetLoans.length;
      const financedShare = totalFinancedCharges * share;
      const upfrontShare = totalUpfrontCharges * share;
      const principalWithFees = l.outstandingPrincipal + financedShare;

      let rate = offer.proposedRate;
      if (
        strategy === 'internal_rate_reduction' &&
        offer.internalRetentionRate !== undefined
      ) {
        rate = offer.internalRetentionRate;
      }

      let tenure = offer.proposedTenureMonths || l.remainingTenureMonths;
      let fixedEmi: number | undefined = undefined;

      if (strategy === 'maintain_tenure_reduce_emi') {
        tenure = l.remainingTenureMonths;
      } else if (strategy === 'maintain_emi_reduce_tenure') {
        fixedEmi = l.currentEmi;
        const req = calculateRequiredTenure(principalWithFees, rate, fixedEmi);
        if (req.negativeAmortisation) hasNegativeAmortisation = true;
        tenure = req.months ?? l.remainingTenureMonths;
      } else if (strategy === 'custom_tenure' && customTenureMonths) {
        tenure = customTenureMonths;
      } else if (strategy === 'custom_emi' && customEmi) {
        fixedEmi = customEmi * share;
        const req = calculateRequiredTenure(principalWithFees, rate, fixedEmi);
        if (req.negativeAmortisation) hasNegativeAmortisation = true;
        tenure = req.months ?? l.remainingTenureMonths;
      } else if (strategy === 'redirect_household_emi') {
        tenure = l.remainingTenureMonths;
      }

      const rateResets: Record<number, number> = {};
      let startRate = rate;
      if (
        offer.promoRate !== undefined &&
        offer.promoDurationMonths &&
        offer.promoDurationMonths > 0
      ) {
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

      if (
        sch.some((r) => r.negativeAmortisation) ||
        (sch.length > 0 && sch[sch.length - 1].closingBalance > 1)
      ) {
        scheduleIncomplete = true;
        if (sch.some((r) => r.negativeAmortisation)) {
          hasNegativeAmortisation = true;
        }
      }

      // Detect individual loan collateral conversion (unsecured -> secured)
      const proposedIsSecured =
        offer.isSecured ??
        (l.isSecured ||
          (l.category === 'personal' &&
            (offer.newLender || '').toLowerCase().includes('bhfl')));
      if (!l.isSecured && proposedIsSecured) {
        collateralConvertedLoanIds.push(l.id);
      }

      proposedSchedules.push(sch);

      const exSch = existingSchedules[idx] || [];
      const exInt = exSch.reduce((s, r) => s + r.interestComponent, 0);
      const propInt = sch.reduce((s, r) => s + r.interestComponent, 0);
      const propRec = sch.reduce((s, r) => s + r.applicableCharges, 0);
      const allocCharges = financedShare + upfrontShare + propRec;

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

  const proposedCombined = combineSchedules(proposedSchedules);
  const proposedTotalEmi = proposedCombined[0]?.scheduledEmi || 0;
  const proposedTenureMonths = proposedCombined.length;
  const proposedFutureInterest = proposedCombined.reduce(
    (s, r) => s + r.interestComponent,
    0
  );
  const totalRecurringCharges = proposedCombined.reduce(
    (s, r) => s + r.applicableCharges,
    0
  );

  // Strategy G: Household EMI Redirection — redirect freed EMI toward unselected loans
  let redirectedExtraSavings = 0;
  if (
    strategy === 'redirect_household_emi' &&
    unselectedLoans.length > 0 &&
    existingTotalEmi > proposedTotalEmi
  ) {
    const freedMonthlyEmi = existingTotalEmi - proposedTotalEmi;
    // Direct freed EMI toward highest-rate unselected loan first (avalanche)
    const targetUnselected = [...unselectedLoans].sort(
      (a, b) => b.currentRate - a.currentRate
    )[0];
    if (targetUnselected) {
      const baseUnselected = generateAmortisationSchedule({
        principal: targetUnselected.outstandingPrincipal,
        annualRate: targetUnselected.currentRate,
        tenureMonths: targetUnselected.remainingTenureMonths,
        fixedEmi: targetUnselected.currentEmi,
        method: targetUnselected.interestMethod,
        startDate,
      });
      const prepayments: Record<number, number> = {};
      for (let m = 1; m <= targetUnselected.remainingTenureMonths; m++) {
        prepayments[m] = freedMonthlyEmi;
      }
      const acceleratedUnselected = generateAmortisationSchedule({
        principal: targetUnselected.outstandingPrincipal,
        annualRate: targetUnselected.currentRate,
        tenureMonths: targetUnselected.remainingTenureMonths,
        fixedEmi: targetUnselected.currentEmi,
        method: targetUnselected.interestMethod,
        startDate,
        prepayments,
      });
      const baseInt = baseUnselected.reduce((s, r) => s + r.interestComponent, 0);
      const accInt = acceleratedUnselected.reduce(
        (s, r) => s + r.interestComponent,
        0
      );
      redirectedExtraSavings = Math.max(0, baseInt - accInt);
    }
  }

  const totalRefinancingExpenses =
    totalUpfrontCharges + totalFinancedCharges + totalRecurringCharges;

  const proposedEmisTotal = proposedCombined.reduce(
    (s, r) => s + r.scheduledEmi + r.additionalPrepayment + r.applicableCharges,
    0
  );
  const totalProposedOutflow = proposedEmisTotal + totalUpfrontCharges;

  const monthlyEmiSavings = existingTotalEmi - proposedTotalEmi;
  const monthsSaved = existingRemainingTenureMonths - proposedTenureMonths;
  const grossInterestSavings =
    existingFutureInterest - proposedFutureInterest + redirectedExtraSavings;
  const netLifetimeSavings =
    existingTotalOutflow - totalProposedOutflow + redirectedExtraSavings;

  const maxMonths = Math.max(
    existingCombined.length,
    proposedCombined.length
  );
  const savingsCashFlows: number[] = [-totalUpfrontCharges];
  let cumDiscounted = -totalUpfrontCharges;
  let economicBreakEvenMonths: number | null =
    totalUpfrontCharges === 0 && totalFinancedCharges === 0 ? 0 : null;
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

  const npvSavings =
    calculateNPV(savingsCashFlows, discountRate) + redirectedExtraSavings * 0.5;

  const simplePaybackMonths =
    monthlyEmiSavings > 0 && totalRefinancingExpenses > 0
      ? Math.ceil(totalRefinancingExpenses / monthlyEmiSavings)
      : totalRefinancingExpenses === 0
      ? 0
      : null;

  const additionalCollateralExposure = targetLoans
    .filter((l) => collateralConvertedLoanIds.includes(l.id))
    .reduce((s, l) => s + l.outstandingPrincipal, 0);

  return {
    hasSelection: true,
    missingOfferLoanIds,
    collateralConvertedLoanIds,
    scheduleIncomplete,
    hasNegativeAmortisation,
    existingTotalPrincipal,
    existingTotalEmi,
    existingRemainingTenureMonths,
    existingFutureInterest,
    existingTotalOutflow,
    proposedPrincipalWithFinancedFees:
      existingTotalPrincipal + totalFinancedCharges,
    proposedTotalEmi,
    proposedTenureMonths,
    proposedFutureInterest,
    totalUpfrontCharges,
    totalFinancedCharges,
    totalRecurringCharges,
    totalRefinancingExpenses,
    monthlyEmiSavings,
    monthsSaved,
    grossInterestSavings,
    redirectedExtraSavings,
    netLifetimeSavings,
    npvSavings,
    totalProposedOutflow,
    simplePaybackMonths,
    economicBreakEvenMonths,
    existingDebtFreeDate:
      existingRemainingTenureMonths > 0
        ? addMonthsToDate(startDate, existingRemainingTenureMonths)
        : '',
    proposedDebtFreeDate:
      scheduleIncomplete || hasNegativeAmortisation || proposedTenureMonths === 0
        ? ''
        : addMonthsToDate(startDate, proposedTenureMonths),
    additionalCollateralExposure,
    existingSchedule: existingCombined,
    proposedSchedule: proposedCombined,
    perLoanComparison,
  };
}
