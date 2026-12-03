import {
  calculateEMI,
  calculateEligiblePrincipal,
  calculateRequiredTenure,
  generateAmortisationSchedule,
} from './core';
import { addMonthsToDate, formatINRCompact } from './formatters';
import type {
  AffordabilityInput,
  AffordabilityResult,
  LoanProfile,
  PrepaymentConfig,
  PrepaymentResult,
  PropertyLTVInput,
  PropertyLTVResult,
  SmartInsight,
  StressTestConfig,
} from './types';

export function simulatePrepayment(
  loan: LoanProfile,
  config: PrepaymentConfig,
  startDate = new Date().toISOString().slice(0, 7) + '-01'
): PrepaymentResult {
  const baselineSchedule = generateAmortisationSchedule({
    principal: loan.outstandingPrincipal,
    annualRate: loan.currentRate,
    tenureMonths: loan.remainingTenureMonths,
    fixedEmi: loan.currentEmi > 0 ? loan.currentEmi : undefined,
    method: loan.interestMethod,
    startDate,
  });

  const prepayments: Record<number, number> = {};
  const maxM = Math.max(loan.remainingTenureMonths, 360);

  for (let m = 1; m <= maxM; m++) {
    let extra = config.monthlyExtra || 0;
    if (config.quarterlyExtra > 0 && m % 3 === 0) {
      extra += config.quarterlyExtra;
    }
    if (config.annualExtra > 0 && m % 12 === 0) {
      extra += config.annualExtra;
    }
    if (config.lumpSumAmount > 0 && m === Math.max(1, config.lumpSumMonth)) {
      extra += config.lumpSumAmount;
    }

    // Annual step-up / salary increment on EMI
    const yearIdx = Math.floor((m - 1) / 12);
    const stepUpPct = (config.annualStepUpPercent || 0) + (config.salaryIncrementPercent || 0);
    if (stepUpPct > 0 && yearIdx > 0 && loan.currentEmi > 0) {
      const steppedEmi = loan.currentEmi * Math.pow(1 + stepUpPct / 100, yearIdx);
      extra += Math.max(0, steppedEmi - loan.currentEmi);
    }

    if (extra > 0) {
      prepayments[m] = (prepayments[m] || 0) + extra;
    }
  }

  for (const irr of config.irregularPrepayments || []) {
    if (irr.month > 0 && irr.amount > 0) {
      prepayments[irr.month] = (prepayments[irr.month] || 0) + irr.amount;
    }
  }

  const revisedSchedule = generateAmortisationSchedule({
    principal: loan.outstandingPrincipal,
    annualRate: loan.currentRate,
    tenureMonths: loan.remainingTenureMonths,
    fixedEmi:
      config.mode === 'reduce_tenure' && loan.currentEmi > 0
        ? loan.currentEmi
        : undefined,
    method: loan.interestMethod,
    startDate,
    prepayments,
    recalcEmiOnPrepayment: config.mode === 'reduce_emi',
  });

  const baselineInterest = baselineSchedule.reduce(
    (s, r) => s + r.interestComponent,
    0
  );
  const revisedInterest = revisedSchedule.reduce(
    (s, r) => s + r.interestComponent,
    0
  );
  const totalPrepaid = revisedSchedule.reduce(
    (s, r) => s + r.additionalPrepayment,
    0
  );
  const prepaymentPenalties = (totalPrepaid * (config.penaltyPercent || 0)) / 100;
  const interestSaved = baselineInterest - revisedInterest;

  return {
    baselineInterest,
    revisedInterest,
    interestSaved,
    prepaymentPenalties,
    netSavings: interestSaved - prepaymentPenalties,
    baselineMonths: baselineSchedule.length,
    revisedMonths: revisedSchedule.length,
    monthsSaved: baselineSchedule.length - revisedSchedule.length,
    baselineDebtFreeDate: addMonthsToDate(startDate, baselineSchedule.length),
    revisedDebtFreeDate: addMonthsToDate(startDate, revisedSchedule.length),
    revisedEmi:
      revisedSchedule[revisedSchedule.length > 1 ? 1 : 0]?.scheduledEmi ||
      loan.currentEmi,
    baselineSchedule,
    revisedSchedule,
  };
}

export interface StressTestLoanResult {
  loanId: string;
  loanName: string;
  baseRate: number;
  stressedRate: number;
  baseEmi: number;
  stressedEmi: number;
  baseTenure: number;
  stressedTenure: number | null;
  baseInterest: number;
  stressedInterest: number;
  additionalInterest: number;
  negativeAmortisation: boolean;
}

export function simulateRateStress(
  loans: LoanProfile[],
  config: StressTestConfig
): StressTestLoanResult[] {
  return loans.map((l) => {
    const stressedRate = Math.max(0, l.currentRate + config.existingRateDelta);
    const baseSch = generateAmortisationSchedule({
      principal: l.outstandingPrincipal,
      annualRate: l.currentRate,
      tenureMonths: l.remainingTenureMonths,
      fixedEmi: l.currentEmi > 0 ? l.currentEmi : undefined,
      method: l.interestMethod,
    });
    const baseInterest = baseSch.reduce((s, r) => s + r.interestComponent, 0);

    const resets: Record<number, number> = {};
    const delayM = Math.max(1, config.delayMonths + 1);
    resets[delayM] = stressedRate;
    for (const fr of config.futureResets) {
      if (fr.month > 0) {
        resets[fr.month] = Math.max(0, l.currentRate + fr.delta);
      }
    }

    let stressedEmi = l.currentEmi;
    let stressedTenure: number | null = l.remainingTenureMonths;
    let negativeAmortisation = false;

    if (config.impactMode === 'emi') {
      stressedEmi = calculateEMI(
        l.outstandingPrincipal,
        stressedRate,
        l.remainingTenureMonths,
        l.interestMethod
      );
      const sch = generateAmortisationSchedule({
        principal: l.outstandingPrincipal,
        annualRate: l.currentRate,
        tenureMonths: l.remainingTenureMonths,
        rateResets: resets,
        method: l.interestMethod,
      });
      const stressedInterest = sch.reduce((s, r) => s + r.interestComponent, 0);
      return {
        loanId: l.id,
        loanName: l.name,
        baseRate: l.currentRate,
        stressedRate,
        baseEmi: l.currentEmi,
        stressedEmi,
        baseTenure: l.remainingTenureMonths,
        stressedTenure: sch.length,
        baseInterest,
        stressedInterest,
        additionalInterest: stressedInterest - baseInterest,
        negativeAmortisation: false,
      };
    }

    // impactMode === 'tenure' or 'both'
    const req = calculateRequiredTenure(
      l.outstandingPrincipal,
      stressedRate,
      l.currentEmi,
      l.interestMethod
    );
    negativeAmortisation = req.negativeAmortisation;
    stressedTenure = req.months;

    const sch = generateAmortisationSchedule({
      principal: l.outstandingPrincipal,
      annualRate: stressedRate,
      tenureMonths: stressedTenure ?? 360,
      fixedEmi: l.currentEmi,
      method: l.interestMethod,
    });
    const stressedInterest = sch.reduce((s, r) => s + r.interestComponent, 0);

    return {
      loanId: l.id,
      loanName: l.name,
      baseRate: l.currentRate,
      stressedRate,
      baseEmi: l.currentEmi,
      stressedEmi: l.currentEmi,
      baseTenure: l.remainingTenureMonths,
      stressedTenure,
      baseInterest,
      stressedInterest,
      additionalInterest: stressedInterest - baseInterest,
      negativeAmortisation,
    };
  });
}

export function calculateLTV(input: PropertyLTVInput): PropertyLTVResult {
  const valuation = input.assessedValue > 0 ? input.assessedValue : input.marketValue;
  const totalProposed =
    input.proposedSecuredDebt + input.additionalTopUp + input.financedCharges;

  const currentLtvPercent =
    valuation > 0 ? (input.existingSecuredDebt / valuation) * 100 : 0;
  const proposedLtvPercent =
    valuation > 0 ? (totalProposed / valuation) * 100 : 0;
  const maxEligibleBorrowing = (valuation * input.maxLtvPercent) / 100;
  const minPropertyValueRequired =
    input.maxLtvPercent > 0 ? (totalProposed * 100) / input.maxLtvPercent : 0;
  const fundingShortfall = Math.max(0, totalProposed - maxEligibleBorrowing);
  const remainingCapacity = Math.max(0, maxEligibleBorrowing - totalProposed);
  const propertyEquity = Math.max(0, input.marketValue - totalProposed);

  return {
    currentLtvPercent,
    proposedLtvPercent,
    maxEligibleBorrowing,
    minPropertyValueRequired,
    fundingShortfall,
    remainingCapacity,
    propertyEquity,
    additionalCollateralExposure: Math.max(
      0,
      totalProposed - input.existingSecuredDebt
    ),
    exceedsMaxLtv: proposedLtvPercent > input.maxLtvPercent,
  };
}

export function calculateAffordability(
  input: AffordabilityInput
): AffordabilityResult {
  const totalIncome = input.monthlyTakeHome + input.otherIncome;
  const stressedIncome = totalIncome * (1 - input.incomeShockPercent / 100);
  const stressedExpenses =
    input.essentialExpenses * (1 + input.expenseShockPercent / 100);

  const totalObligations = input.existingEmis + input.otherObligations;
  const emiToIncomePercent =
    stressedIncome > 0 ? (input.existingEmis / stressedIncome) * 100 : 0;
  const foirPercent =
    stressedIncome > 0 ? (totalObligations / stressedIncome) * 100 : 0;

  const disposableIncome = Math.max(0, stressedIncome - stressedExpenses);
  const monthlySurplus =
    stressedIncome - stressedExpenses - totalObligations - input.monthlySavingsTarget;

  const maxAllowedObligations =
    (stressedIncome * input.maxDebtServiceRatioPercent) / 100;
  const maxAffordableEmi = Math.max(
    0,
    Math.min(
      maxAllowedObligations - input.otherObligations,
      disposableIncome - input.monthlySavingsTarget - input.otherObligations
    )
  );

  const estimatedAffordableLoan = calculateEligiblePrincipal(
    maxAffordableEmi,
    input.assumedRate,
    input.assumedTenureMonths,
    'reducing'
  );

  const monthlyBurn = stressedExpenses + totalObligations;
  const emergencyFundMonths =
    monthlyBurn > 0 ? input.emergencyFundBalance / monthlyBurn : 0;

  return {
    totalIncome,
    stressedIncome,
    stressedExpenses,
    emiToIncomePercent,
    foirPercent,
    disposableIncome,
    monthlySurplus,
    maxAffordableEmi,
    estimatedAffordableLoan,
    emergencyFundMonths,
    threeMonthRequirement: monthlyBurn * 3,
    sixMonthRequirement: monthlyBurn * 6,
  };
}

export function generatePortfolioInsights(params: {
  loans: LoanProfile[];
  netRefinanceSavings: number;
  paybackMonths: number | null;
  monthsSavedWithSameEmi: number;
  ltvExceedsLimit: boolean;
  proposedLtv: number;
  maxLtv: number;
}): SmartInsight[] {
  const {
    loans,
    netRefinanceSavings,
    paybackMonths,
    monthsSavedWithSameEmi,
    ltvExceedsLimit,
    proposedLtv,
    maxLtv,
  } = params;

  const active = loans.filter((l) => !l.isArchived && l.outstandingPrincipal > 0);
  if (active.length === 0) return [];

  const insights: SmartInsight[] = [];

  const highestRateLoan = [...active].sort((a, b) => b.currentRate - a.currentRate)[0];
  if (highestRateLoan) {
    insights.push({
      id: 'highest-rate',
      severity: highestRateLoan.currentRate >= 10 ? 'warning' : 'info',
      title: `Highest-interest loan: ${highestRateLoan.name}`,
      description: `Carrying ${highestRateLoan.currentRate.toFixed(2)}% p.a. on ${formatINRCompact(
        highestRateLoan.outstandingPrincipal
      )} outstanding. Prioritise this for refinancing or prepayment.`,
      metric: `${highestRateLoan.currentRate.toFixed(2)}%`,
    });
  }

  if (netRefinanceSavings > 0) {
    insights.push({
      id: 'refinance-savings',
      severity: 'positive',
      title: `Refinancing saves ${formatINRCompact(netRefinanceSavings)} net`,
      description: `After accounting for all configured transfer charges, refinancing reduces lifetime borrowing cost by ${formatINRCompact(
        netRefinanceSavings
      )}.`,
      metric: formatINRCompact(netRefinanceSavings),
    });
  } else if (netRefinanceSavings < 0) {
    insights.push({
      id: 'refinance-cost',
      severity: 'negative',
      title: `Proposed refinance increases total cost by ${formatINRCompact(
        Math.abs(netRefinanceSavings)
      )}`,
      description:
        'A lower EMI with an extended tenure or high upfront charges can increase total lifetime interest.',
      metric: formatINRCompact(netRefinanceSavings),
    });
  }

  if (monthsSavedWithSameEmi > 0) {
    insights.push({
      id: 'same-emi-tenure',
      severity: 'positive',
      title: `Debt-free ${monthsSavedWithSameEmi} months earlier by keeping current EMI`,
      description: `Maintaining your existing monthly outflow after lowering rates cuts ${monthsSavedWithSameEmi} months off your repayment timeline.`,
      metric: `-${monthsSavedWithSameEmi} mos`,
    });
  }

  if (paybackMonths !== null && paybackMonths > 0) {
    insights.push({
      id: 'fee-recovery',
      severity: paybackMonths > 24 ? 'warning' : 'info',
      title: `Transfer charges recover in ${paybackMonths} months`,
      description: `Based on monthly EMI savings, your refinancing expenses take ${paybackMonths} months to break even.`,
      metric: `${paybackMonths} mos`,
    });
  }

  if (ltvExceedsLimit) {
    insights.push({
      id: 'ltv-warning',
      severity: 'negative',
      title: `Proposed LTV (${proposedLtv.toFixed(1)}%) exceeds ${maxLtv}% limit`,
      description:
        'Consolidated secured borrowing exceeds your assumed property LTV cap. You may need additional collateral or a smaller top-up.',
      metric: `${proposedLtv.toFixed(1)}%`,
    });
  }

  return insights;
}
