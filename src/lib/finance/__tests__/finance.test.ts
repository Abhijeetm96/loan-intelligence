import { describe, expect, it } from 'vitest';
import {
  calculateAPR,
  calculateEMI,
  calculateEligiblePrincipal,
  calculateFeesBreakdown,
  calculateImpliedRate,
  calculateLTV,
  calculateNPV,
  calculateOutstandingBalance,
  calculateRequiredTenure,
  createDemoCharges,
  createDemoLoans,
  createDemoOffers,
  generateAmortisationSchedule,
  parseLoanStatementText,
  parsedPdfToLoanProfile,
  resolveChargesFromRegistry,
  simulatePrepayment,
  simulateRateStress,
  simulateRefinancing,
} from '../index';

describe('Financial Calculation Engine', () => {
  it('calculates standard reducing-balance EMI accurately', () => {
    // ₹60,00,000 at 8.80% for 240 months
    const emi = calculateEMI(6_000_000, 8.8, 240, 'reducing');
    expect(emi).toBeCloseTo(53_214.22, 1);
  });

  it('handles zero-interest and zero-principal edge cases without NaN/Infinity', () => {
    expect(calculateEMI(1_200_000, 0, 12, 'reducing')).toBeCloseTo(100_000, 2);
    expect(calculateEMI(0, 8.5, 120, 'reducing')).toBe(0);
    expect(calculateEMI(500_000, 8.5, 0, 'reducing')).toBe(0);
  });

  it('solves for eligible principal, required tenure, and implied rate consistently', () => {
    const P = 1_200_000;
    const rate = 10.55;
    const n = 84;
    const emi = calculateEMI(P, rate, n, 'reducing');

    expect(calculateEligiblePrincipal(emi, rate, n, 'reducing')).toBeCloseTo(P, 0);
    const req = calculateRequiredTenure(P, rate, emi, 'reducing');
    expect(req.negativeAmortisation).toBe(false);
    expect(req.months).toBe(n);

    const implied = calculateImpliedRate(P, emi, n, 'reducing');
    expect(implied).not.toBeNull();
    expect(implied!).toBeCloseTo(rate, 2);
  });

  it('detects negative amortisation when EMI is below monthly interest', () => {
    const req = calculateRequiredTenure(5_000_000, 10, 30_000, 'reducing');
    // Monthly interest is ~41,667 > 30,000
    expect(req.negativeAmortisation).toBe(true);
    expect(req.months).toBeNull();
  });

  it('reconciles amortisation schedule: total principal equals financed principal and closing balance reaches 0', () => {
    const P = 1_500_000;
    const schedule = generateAmortisationSchedule({
      principal: P,
      annualRate: 9.25,
      tenureMonths: 60,
    });
    expect(schedule.length).toBe(60);
    const totalPrincipalPaid = schedule.reduce(
      (s, r) => s + r.principalComponent + r.additionalPrepayment,
      0
    );
    expect(totalPrincipalPaid).toBeCloseTo(P, 0);
    expect(schedule[schedule.length - 1].closingBalance).toBe(0);
  });

  it('calculates demo personal loan EMI and outstanding balance dynamically', () => {
    const loans = createDemoLoans();
    const pl = loans.find((l) => l.id === 'demo-personal-1')!;
    expect(pl.currentEmi).toBe(Math.round(calculateEMI(1_200_000, 10.55, 84)));
    const expectedBal = calculateOutstandingBalance(1_200_000, 10.55, 84, 12);
    expect(pl.outstandingPrincipal).toBeCloseTo(expectedBal, 1);
  });

  it('compares upfront vs financed fees without double-counting financed charges', () => {
    const loans = createDemoLoans();
    const offers = createDemoOffers();
    const charges = createDemoCharges();

    const upfrontRes = simulateRefinancing({
      loans,
      selectedLoanIds: loans.map((l) => l.id),
      offers,
      charges,
      strategy: 'maintain_tenure_reduce_emi',
      feeMode: 'upfront',
    });

    const financedRes = simulateRefinancing({
      loans,
      selectedLoanIds: loans.map((l) => l.id),
      offers,
      charges,
      strategy: 'maintain_tenure_reduce_emi',
      feeMode: 'financed',
    });

    expect(upfrontRes.totalFinancedCharges).toBe(0);
    expect(upfrontRes.totalUpfrontCharges).toBeGreaterThan(0);
    expect(financedRes.totalUpfrontCharges).toBe(0);
    expect(financedRes.totalFinancedCharges).toBeCloseTo(upfrontRes.totalUpfrontCharges, 1);
    expect(financedRes.proposedPrincipalWithFinancedFees).toBeCloseTo(
      financedRes.existingTotalPrincipal + financedRes.totalFinancedCharges,
      1
    );
    // Financed fees cost more in total outflow due to interest on the financed fee
    expect(financedRes.totalProposedOutflow).toBeGreaterThan(upfrontRes.totalProposedOutflow);
    expect(upfrontRes.netLifetimeSavings).toBeGreaterThan(0);
  });

  it('reduces tenure significantly when maintaining existing EMI at lower rate', () => {
    const loans = createDemoLoans();
    const offers = createDemoOffers();
    const charges = createDemoCharges();

    const sameEmiRes = simulateRefinancing({
      loans,
      selectedLoanIds: loans.map((l) => l.id),
      offers,
      charges,
      strategy: 'maintain_emi_reduce_tenure',
      feeMode: 'upfront',
    });

    expect(sameEmiRes.monthsSaved).toBeGreaterThan(10);
    expect(sameEmiRes.netLifetimeSavings).toBeGreaterThan(0);
  });

  it('simulates lump-sum and monthly prepayments accurately', () => {
    const loans = createDemoLoans();
    const home1 = loans[0];
    const res = simulatePrepayment(home1, {
      mode: 'reduce_tenure',
      lumpSumAmount: 200_000,
      lumpSumMonth: 3,
      monthlyExtra: 5_000,
      quarterlyExtra: 0,
      annualExtra: 0,
      annualStepUpPercent: 0,
      salaryIncrementPercent: 0,
      irregularPrepayments: [],
      penaltyPercent: 0,
    });
    expect(res.interestSaved).toBeGreaterThan(0);
    expect(res.monthsSaved).toBeGreaterThan(0);
    expect(res.revisedSchedule[res.revisedSchedule.length - 1].closingBalance).toBe(0);
  });

  it('simulates rate stress test and detects negative amortisation on extreme shock', () => {
    const loans = createDemoLoans();
    const stressed = simulateRateStress([loans[0]], {
      existingRateDelta: 4.5,
      proposedRateDelta: 0,
      delayMonths: 0,
      impactMode: 'tenure',
      futureResets: [],
    });
    expect(stressed[0].stressedRate).toBeCloseTo(13.3, 1);
    // At 13.3% on ₹57.31L, monthly interest is ~₹63,528 > ₹52,930 EMI
    expect(stressed[0].negativeAmortisation).toBe(true);
  });

  it('computes NPV, APR, LTV, and Fees breakdown cleanly', () => {
    const npv = calculateNPV([-50_000, 10_000, 10_000, 10_000, 10_000, 10_000, 10_000], 8);
    expect(npv).toBeGreaterThan(0);

    const apr = calculateAPR(98_000, Array(12).fill(8_792));
    expect(apr).not.toBeNull();
    expect(apr!).toBeGreaterThan(10);

    const ltv = calculateLTV({
      marketValue: 12_000_000,
      assessedValue: 12_000_000,
      existingSecuredDebt: 7_287_809,
      proposedSecuredDebt: 8_350_000,
      maxLtvPercent: 75,
      additionalTopUp: 0,
      financedCharges: 0,
    });
    expect(ltv.exceedsMaxLtv).toBe(false);
    expect(ltv.remainingCapacity).toBeGreaterThan(0);

    const fees = calculateFeesBreakdown(createDemoCharges(), createDemoLoans());
    expect(fees.totalUpfront).toBeGreaterThan(0);
  });

  it('auto-resolves LICHFL -> BHFL Karnataka charges across 3 scenarios without duplicating property fees or taxing stamp duty', () => {
    const loans = createDemoLoans();
    const homeOnlyIds = ['demo-home-1', 'demo-home-2'];

    const low = resolveChargesFromRegistry({
      loans,
      selectedLoanIds: homeOnlyIds,
      existingLenderId: 'lichfl',
      proposedLenderId: 'bhfl',
      propertyState: 'karnataka',
      costScenario: 'low_cost',
      separateMortgageInstruments: false,
    });

    const ill = resolveChargesFromRegistry({
      loans,
      selectedLoanIds: homeOnlyIds,
      existingLenderId: 'lichfl',
      proposedLenderId: 'bhfl',
      propertyState: 'karnataka',
      costScenario: 'illustrative',
      separateMortgageInstruments: false,
    });

    const ceil = resolveChargesFromRegistry({
      loans,
      selectedLoanIds: homeOnlyIds,
      existingLenderId: 'lichfl',
      proposedLenderId: 'bhfl',
      propertyState: 'karnataka',
      costScenario: 'published_ceiling',
      separateMortgageInstruments: false,
    });

    const lowBd = calculateFeesBreakdown(low, loans.filter((l) => homeOnlyIds.includes(l.id)));
    const illBd = calculateFeesBreakdown(ill, loans.filter((l) => homeOnlyIds.includes(l.id)));
    const ceilBd = calculateFeesBreakdown(ceil, loans.filter((l) => homeOnlyIds.includes(l.id)));

    expect(lowBd.totalOneTime).toBeLessThan(illBd.totalOneTime);
    expect(illBd.totalOneTime).toBeLessThan(ceilBd.totalOneTime);

    // Karnataka MODT stamp duty and registration must have 0 GST
    const modt = ill.find((c) => c.category === 'stamp_duty')!;
    const reg = ill.find((c) => c.category === 'registration')!;
    expect(modt.gstRate).toBe(0);
    expect(reg.gstRate).toBe(0);

    // Single mortgage instrument: MODT appears once, separate instruments: appears twice
    const sep = resolveChargesFromRegistry({
      loans,
      selectedLoanIds: homeOnlyIds,
      existingLenderId: 'lichfl',
      proposedLenderId: 'bhfl',
      propertyState: 'karnataka',
      costScenario: 'illustrative',
      separateMortgageInstruments: true,
    });
    expect(sep.filter((c) => c.category === 'stamp_duty').length).toBe(2);
    expect(ill.filter((c) => c.category === 'stamp_duty').length).toBe(1);

    // Rate conversion & physical statement excluded from base refinancing
    expect(ill.some((c) => c.name.includes('Conversion'))).toBe(false);
    expect(ill.some((c) => c.name.includes('Physical Account Statement'))).toBe(false);
  });

  it('extracts loan details from Indian lender PDF statement text accurately', () => {
    const sampleText = `
      LIC HOUSING FINANCE LIMITED
      Housing Loan Account Statement
      Loan Account No: LICHFL-9928174
      Sanctioned Amount: Rs. 60,00,000.00
      Outstanding Principal: ₹57,31,921.06
      Current Interest Rate: 8.80% p.a. (Floating - LHPLR)
      Current EMI: ₹52,930
      Original Tenure: 240 Months
      Remaining Tenure: 217 Months
      EMIs Paid: 23
      Future Interest: ₹57,18,114.94
    `;
    const parsed = parseLoanStatementText(sampleText);
    expect(parsed.lender).toBe('LIC Housing Finance');
    expect(parsed.loanCategory).toBe('home');
    expect(parsed.originalAmount).toBe(6_000_000);
    expect(parsed.outstandingPrincipal).toBeCloseTo(5_731_921.06, 2);
    expect(parsed.currentRate).toBe(8.8);
    expect(parsed.currentEmi).toBe(52_930);
    expect(parsed.remainingTenureMonths).toBe(217);
    expect(parsed.rateType).toBe('floating');

    const profile = parsedPdfToLoanProfile(parsed);
    expect(profile.lender).toBe('LIC Housing Finance');
    expect(profile.outstandingPrincipal).toBeCloseTo(5_731_921.06, 2);
  });

  it('prevents overlapping home loan and top-up processing charges', () => {
    const loans = createDemoLoans();
    const allIds = loans.map((l) => l.id);
    const resolved = resolveChargesFromRegistry({
      loans,
      selectedLoanIds: allIds,
      existingLenderId: 'lichfl',
      proposedLenderId: 'bhfl',
      propertyState: 'karnataka',
      costScenario: 'illustrative',
      separateMortgageInstruments: false,
    });
    const bd = calculateFeesBreakdown(resolved, loans);
    const hlProc = bd.items.find((i) => i.charge.registryId === 'reg-bhfl-hl-proc')!;
    const topupProc = bd.items.find((i) => i.charge.registryId === 'reg-bhfl-topup-proc')!;
    const homePrincipal = loans[0].outstandingPrincipal + loans[1].outstandingPrincipal;
    expect(hlProc.baseAmount).toBeCloseTo(homePrincipal * 0.0025, 1);
    expect(topupProc.baseAmount).toBeCloseTo(loans[2].outstandingPrincipal * 0.0025, 1);
  });

  it('does not silently refinance all loans when none are selected and flags missing offers', () => {
    const loans = createDemoLoans();
    const emptyRes = simulateRefinancing({
      loans,
      selectedLoanIds: [],
      offers: {},
      charges: [],
      strategy: 'maintain_tenure_reduce_emi',
    });
    expect(emptyRes.hasSelection).toBe(false);
    expect(emptyRes.existingTotalPrincipal).toBe(0);
    expect(emptyRes.netLifetimeSavings).toBe(0);

    const missingOfferRes = simulateRefinancing({
      loans,
      selectedLoanIds: ['demo-home-1'],
      offers: {},
      charges: [],
      strategy: 'maintain_tenure_reduce_emi',
    });
    expect(missingOfferRes.missingOfferLoanIds).toEqual(['demo-home-1']);
    expect(missingOfferRes.perLoanComparison[0].proposedRate).toBe(loans[0].currentRate);
  });

  it('detects individual loan collateral conversion and completes household EMI redirection', () => {
    const loans = createDemoLoans();
    const offers = createDemoOffers();
    // Refinancing only personal loan into BHFL top-up (secured)
    const plOnly = simulateRefinancing({
      loans,
      selectedLoanIds: ['demo-personal-1'],
      offers,
      charges: [],
      strategy: 'maintain_tenure_reduce_emi',
    });
    expect(plOnly.collateralConvertedLoanIds).toContain('demo-personal-1');
    expect(plOnly.additionalCollateralExposure).toBeCloseTo(loans[2].outstandingPrincipal, 1);

    // Household EMI redirection: refinance home loans, redirect freed EMI to personal loan
    const redirected = simulateRefinancing({
      loans,
      selectedLoanIds: ['demo-home-1', 'demo-home-2'],
      offers,
      charges: [],
      strategy: 'redirect_household_emi',
    });
    expect(redirected.redirectedExtraSavings).toBeGreaterThan(0);
  });

  it('detects negative amortisation and incomplete schedule without misleading debt-free date', () => {
    const loans = createDemoLoans();
    const negRes = simulateRefinancing({
      loans,
      selectedLoanIds: ['demo-home-1'],
      offers: {
        'demo-home-1': {
          loanId: 'demo-home-1',
          newLender: 'High Rate Test',
          proposedRate: 15,
          proposedTenureMonths: 217,
          rateType: 'floating',
        },
      },
      charges: [],
      strategy: 'maintain_emi_reduce_tenure',
    });
    expect(negRes.hasNegativeAmortisation).toBe(true);
    expect(negRes.proposedDebtFreeDate).toBe('');
  });
});
