import type {
  ChargeRegistryRecord,
  CostScenarioMode,
  LoanCharge,
  LoanProfile,
} from './types';

export const REGISTRY_VERSION = '2026.12.1';

export interface LenderOption {
  id: string;
  name: string;
  shortName: string;
  officialUrl: string;
}

export interface StateOption {
  id: string;
  name: string;
  modtSupported: boolean;
}

export const SUPPORTED_LENDERS: LenderOption[] = [
  {
    id: 'bhfl',
    name: 'Bajaj Housing Finance (BHFL)',
    shortName: 'BHFL',
    officialUrl: 'https://www.bajajhousingfinance.in/home-loan-balance-transfer',
  },
  {
    id: 'lichfl',
    name: 'LIC Housing Finance (LICHFL)',
    shortName: 'LICHFL',
    officialUrl: 'https://cdn.lichousing.com/2024/12/fees_and_other_charges.pdf',
  },
  {
    id: 'other_bank',
    name: 'Other Scheduled Commercial Bank',
    shortName: 'Other Bank',
    officialUrl: '',
  },
  {
    id: 'other_nbfc',
    name: 'Other NBFC / HFC',
    shortName: 'Other NBFC',
    officialUrl: '',
  },
];

export const SUPPORTED_STATES: StateOption[] = [
  { id: 'karnataka', name: 'Karnataka', modtSupported: true },
  { id: 'maharashtra', name: 'Maharashtra (Editable)', modtSupported: true },
  { id: 'delhi', name: 'Delhi NCR (Editable)', modtSupported: true },
  { id: 'other', name: 'Other State (Editable)', modtSupported: false },
];

export const BHFL_SOURCES = {
  mitc: 'https://www.bajajhousingfinance.in/documents/37350/8865041/Final%20-%20MITC-Retail_%28Secured_and_Unsecured%29-English.pdf',
  bt: 'https://www.bajajhousingfinance.in/home-loan-balance-transfer',
  notice: 'https://www.bajajhousingfinance.in/notice-board',
};

export const KARNATAKA_SOURCES = {
  modt: 'https://www.bajajfinserv.in/what-is-modt-charges-karnataka',
  kaveri: 'https://kaveri.karnataka.gov.in/landing-page',
  cag: 'https://cag.gov.in/uploads/download_audit_report/2026/Report-of-the-Comptroller-and-Auditor-General-of-India-on-State-Revenues-for-the-period-ended-March-2024--Report-No.-3-of-2026-069c60d8a133e16.82085064.pdf',
};

export const LICHFL_SOURCES = {
  feesPdf: 'https://cdn.lichousing.com/2024/12/fees_and_other_charges.pdf',
};

export const DEFAULT_CHARGES_REGISTRY: ChargeRegistryRecord[] = [
  // ==================== BAJAJ HOUSING FINANCE (BHFL) ====================
  {
    id: 'reg-bhfl-hl-proc',
    lenderId: 'bhfl',
    loanCategory: 'home',
    state: 'all',
    chargeName: 'BHFL Home Loan Processing Fee',
    chargeCategory: 'processing',
    payerGroup: 'lender_fee',
    calculationMethod: 'pct_outstanding',
    calculationBase: 'secured_amount',
    fixedAmount: 0,
    percentageRate: 4.0, // Published maximum
    illustrativeRate: 0.25, // Illustrative negotiated
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2025-01-01',
    sourceUrl: BHFL_SOURCES.mitc,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_max',
    applicabilityConditions:
      'Published maximum up to 4% + GST; illustrative negotiated fee 0.25% + GST (editable).',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_application',
    waiverEligible: true,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-bhfl-topup-proc',
    lenderId: 'bhfl',
    loanCategory: 'topup',
    state: 'all',
    chargeName: 'BHFL Top-Up Processing Fee',
    chargeCategory: 'processing',
    payerGroup: 'lender_fee',
    calculationMethod: 'pct_outstanding',
    calculationBase: 'outstanding',
    fixedAmount: 0,
    percentageRate: 4.0,
    illustrativeRate: 0.25,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2025-01-01',
    sourceUrl: BHFL_SOURCES.mitc,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_max',
    applicabilityConditions:
      'Applicable when refinancing personal/unsecured debt into a BHFL Top-Up; max 4% + GST.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_loan_account',
    waiverEligible: true,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-bhfl-origination',
    lenderId: 'bhfl',
    loanCategory: 'all',
    state: 'all',
    chargeName: 'BHFL Mortgage Origination Fee',
    chargeCategory: 'origination',
    payerGroup: 'lender_fee',
    calculationMethod: 'fixed',
    calculationBase: 'custom',
    fixedAmount: 10000,
    percentageRate: 0,
    illustrativeAmount: 10000,
    maximumAmount: 10000,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2025-01-01',
    sourceUrl: BHFL_SOURCES.mitc,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_max',
    applicabilityConditions: 'Maximum ₹10,000 + GST per mortgage origination.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_mortgage_instrument',
    waiverEligible: true,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-bhfl-legal-tech',
    lenderId: 'bhfl',
    loanCategory: 'all',
    state: 'all',
    chargeName: 'BHFL Legal & Technical Verification',
    chargeCategory: 'legal_valuation',
    payerGroup: 'lender_fee',
    calculationMethod: 'fixed',
    calculationBase: 'custom',
    fixedAmount: 5000,
    percentageRate: 0,
    illustrativeAmount: 5000,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2025-01-01',
    sourceUrl: BHFL_SOURCES.bt,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_fixed',
    applicabilityConditions: '₹5,000 + GST per property collateral.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_property',
    waiverEligible: true,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-bhfl-foreclosure-float',
    lenderId: 'bhfl',
    loanCategory: 'home',
    state: 'all',
    chargeName: 'BHFL Floating Individual Home Loan Foreclosure',
    chargeCategory: 'foreclosure',
    payerGroup: 'existing_exit_fee',
    calculationMethod: 'fixed',
    calculationBase: 'outstanding',
    fixedAmount: 0,
    percentageRate: 0,
    gstApplicable: false,
    gstPercentage: 0,
    effectiveDate: '2025-01-01',
    sourceUrl: BHFL_SOURCES.mitc,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_fixed',
    applicabilityConditions: 'NIL for individual floating-rate home loans (non-business).',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_loan_account',
    waiverEligible: false,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-bhfl-foreclosure-fixed',
    lenderId: 'bhfl',
    loanCategory: 'all',
    state: 'all',
    chargeName: 'BHFL Fixed-Rate Loan Foreclosure',
    chargeCategory: 'foreclosure',
    payerGroup: 'existing_exit_fee',
    calculationMethod: 'pct_outstanding',
    calculationBase: 'outstanding',
    fixedAmount: 0,
    percentageRate: 4.0,
    illustrativeRate: 4.0,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2025-01-01',
    sourceUrl: BHFL_SOURCES.mitc,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_max',
    applicabilityConditions: 'Generally 4% + GST on fixed-rate loans, subject to exceptions.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_loan_account',
    waiverEligible: true,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-bhfl-rate-conv',
    lenderId: 'bhfl',
    loanCategory: 'all',
    state: 'all',
    chargeName: 'BHFL Interest Rate / Benchmark Conversion',
    chargeCategory: 'other',
    payerGroup: 'lender_fee',
    calculationMethod: 'pct_outstanding',
    calculationBase: 'outstanding',
    fixedAmount: 0,
    percentageRate: 2.0,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2025-01-01',
    sourceUrl: BHFL_SOURCES.notice,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_max',
    applicabilityConditions: 'Up to 2% + GST for future rate/benchmark switches (excluded from base transfer cost).',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_loan_account',
    waiverEligible: true,
    includeInBaseRefinance: false,
  },
  {
    id: 'reg-bhfl-phys-stmt',
    lenderId: 'bhfl',
    loanCategory: 'all',
    state: 'all',
    chargeName: 'BHFL Physical Account Statement',
    chargeCategory: 'documentation',
    payerGroup: 'other_expense',
    calculationMethod: 'fixed',
    calculationBase: 'custom',
    fixedAmount: 500,
    percentageRate: 0,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2025-01-01',
    sourceUrl: BHFL_SOURCES.mitc,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_max',
    applicabilityConditions: 'Up to ₹500 + GST for physical statement requests (excluded from base transfer cost).',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_document_request',
    waiverEligible: true,
    includeInBaseRefinance: false,
  },

  // ==================== LIC HOUSING FINANCE (LICHFL) ====================
  {
    id: 'reg-lichfl-foreclosure-float',
    lenderId: 'lichfl',
    loanCategory: 'home',
    state: 'all',
    chargeName: 'LICHFL Floating Non-Business Foreclosure',
    chargeCategory: 'foreclosure',
    payerGroup: 'existing_exit_fee',
    calculationMethod: 'fixed',
    calculationBase: 'outstanding',
    fixedAmount: 0,
    percentageRate: 0,
    gstApplicable: false,
    gstPercentage: 0,
    effectiveDate: '2024-12-01',
    sourceUrl: LICHFL_SOURCES.feesPdf,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_fixed',
    applicabilityConditions: 'NIL for individual floating-rate non-business housing loans.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_loan_account',
    waiverEligible: false,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-lichfl-doc-retrieval',
    lenderId: 'lichfl',
    loanCategory: 'all',
    state: 'all',
    chargeName: 'LICHFL Document Retrieval Fee',
    chargeCategory: 'documentation',
    payerGroup: 'existing_exit_fee',
    calculationMethod: 'fixed',
    calculationBase: 'custom',
    fixedAmount: 2500,
    percentageRate: 0,
    illustrativeAmount: 2500,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2024-12-01',
    sourceUrl: LICHFL_SOURCES.feesPdf,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_fixed',
    applicabilityConditions: '₹2,500 + GST for retrieving original title deeds on closure/transfer.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_property',
    waiverEligible: false,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-lichfl-lod',
    lenderId: 'lichfl',
    loanCategory: 'all',
    state: 'all',
    chargeName: 'LICHFL List of Documents (LOD)',
    chargeCategory: 'documentation',
    payerGroup: 'existing_exit_fee',
    calculationMethod: 'fixed',
    calculationBase: 'custom',
    fixedAmount: 500,
    percentageRate: 0,
    illustrativeAmount: 500,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2024-12-01',
    sourceUrl: LICHFL_SOURCES.feesPdf,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_fixed',
    applicabilityConditions: '₹500 + GST per LOD request required for balance transfer.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_property',
    waiverEligible: false,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-lichfl-photocopy',
    lenderId: 'lichfl',
    loanCategory: 'all',
    state: 'all',
    chargeName: 'LICHFL Title Document Photocopies',
    chargeCategory: 'documentation',
    payerGroup: 'existing_exit_fee',
    calculationMethod: 'fixed',
    calculationBase: 'custom',
    fixedAmount: 1000,
    percentageRate: 0,
    illustrativeAmount: 1000,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2024-12-01',
    sourceUrl: LICHFL_SOURCES.feesPdf,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_fixed',
    applicabilityConditions: '₹1,000 + GST for certified photocopies of deposited title deeds.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_property',
    waiverEligible: false,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-lichfl-rate-conv-hl',
    lenderId: 'lichfl',
    loanCategory: 'home',
    state: 'all',
    chargeName: 'LICHFL Housing Loan Rate Conversion',
    chargeCategory: 'other',
    payerGroup: 'lender_fee',
    calculationMethod: 'fixed',
    calculationBase: 'custom',
    fixedAmount: 3000,
    percentageRate: 0,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2024-12-01',
    sourceUrl: LICHFL_SOURCES.feesPdf,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_fixed',
    applicabilityConditions: '₹3,000 + GST for internal rate conversion (applicable in counteroffer scenario).',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_loan_account',
    waiverEligible: true,
    includeInBaseRefinance: false,
  },
  {
    id: 'reg-lichfl-cersai',
    lenderId: 'lichfl',
    loanCategory: 'all',
    state: 'all',
    chargeName: 'LICHFL CERSAI Charge (> ₹5 Lakh)',
    chargeCategory: 'other',
    payerGroup: 'lender_fee',
    calculationMethod: 'fixed',
    calculationBase: 'custom',
    fixedAmount: 100,
    percentageRate: 0,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2024-12-01',
    sourceUrl: LICHFL_SOURCES.feesPdf,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'published_fixed',
    applicabilityConditions: '₹50 + GST up to ₹5 lakh; ₹100 + GST above ₹5 lakh.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_mortgage_instrument',
    waiverEligible: false,
    includeInBaseRefinance: true,
  },

  // ==================== KARNATAKA STATUTORY CHARGES ====================
  {
    id: 'reg-ka-modt',
    lenderId: 'state',
    loanCategory: 'all',
    state: 'karnataka',
    chargeName: 'Karnataka MODT Stamp Duty',
    chargeCategory: 'stamp_duty',
    payerGroup: 'government_fee',
    calculationMethod: 'pct_outstanding',
    calculationBase: 'secured_amount',
    fixedAmount: 0,
    percentageRate: 0.5,
    illustrativeRate: 0.5,
    gstApplicable: false, // Statutory stamp duty is NOT subject to GST
    gstPercentage: 0,
    effectiveDate: '2024-04-01',
    sourceUrl: KARNATAKA_SOURCES.modt,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'statutory',
    applicabilityConditions:
      '0.50% on secured mortgage instrument amount in Karnataka. Not subject to GST.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_mortgage_instrument',
    waiverEligible: false,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-ka-reg',
    lenderId: 'state',
    loanCategory: 'all',
    state: 'karnataka',
    chargeName: 'Karnataka Mortgage Registration (Provisional)',
    chargeCategory: 'registration',
    payerGroup: 'government_fee',
    calculationMethod: 'pct_outstanding',
    calculationBase: 'secured_amount',
    fixedAmount: 0,
    percentageRate: 0.1,
    illustrativeRate: 0.1,
    gstApplicable: false, // Statutory registration is NOT subject to GST
    gstPercentage: 0,
    effectiveDate: '2024-04-01',
    sourceUrl: KARNATAKA_SOURCES.kaveri,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'verification_required',
    applicabilityConditions:
      '0.10% provisional pending official instrument-specific Kaveri confirmation. Distinct from sale deed registration.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_mortgage_instrument',
    waiverEligible: false,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-ka-scanning',
    lenderId: 'state',
    loanCategory: 'all',
    state: 'karnataka',
    chargeName: 'Karnataka Document Scanning (₹35/pg, est. 30 pgs)',
    chargeCategory: 'other',
    payerGroup: 'government_fee',
    calculationMethod: 'fixed',
    calculationBase: 'custom',
    fixedAmount: 1050,
    percentageRate: 0,
    illustrativeAmount: 1050,
    gstApplicable: false,
    gstPercentage: 0,
    effectiveDate: '2024-04-01',
    sourceUrl: KARNATAKA_SOURCES.cag,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'illustrative',
    applicabilityConditions: '₹35 per page illustrative estimate (assumed 30 pages).',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_mortgage_instrument',
    waiverEligible: false,
    includeInBaseRefinance: true,
  },
  {
    id: 'reg-ka-cersai',
    lenderId: 'state',
    loanCategory: 'all',
    state: 'karnataka',
    chargeName: 'CERSAI Statutory Security Registration',
    chargeCategory: 'other',
    payerGroup: 'government_fee',
    calculationMethod: 'fixed',
    calculationBase: 'custom',
    fixedAmount: 100,
    percentageRate: 0,
    illustrativeAmount: 100,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2024-01-01',
    sourceUrl: LICHFL_SOURCES.feesPdf,
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'statutory',
    applicabilityConditions: 'Statutory CERSAI filing fee (₹100 + GST for loans > ₹5 lakh).',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_mortgage_instrument',
    waiverEligible: false,
    includeInBaseRefinance: true,
  },

  // ==================== GENERIC / UNSECURED FALLBACK ====================
  {
    id: 'reg-gen-pl-foreclosure',
    lenderId: 'generic',
    loanCategory: 'personal',
    state: 'all',
    chargeName: 'Personal Loan Foreclosure Penalty (Illustrative 3%)',
    chargeCategory: 'foreclosure',
    payerGroup: 'existing_exit_fee',
    calculationMethod: 'pct_outstanding',
    calculationBase: 'outstanding',
    fixedAmount: 0,
    percentageRate: 3.0,
    illustrativeRate: 3.0,
    gstApplicable: true,
    gstPercentage: 18,
    effectiveDate: '2025-01-01',
    sourceUrl: '',
    lastVerifiedDate: '2026-12-03',
    verificationStatus: 'illustrative',
    applicabilityConditions:
      'Illustrative 3% + GST exit fee on fixed-rate / unsecured personal loans if included.',
    refundable: false,
    frequency: 'one_time',
    scope: 'per_loan_account',
    waiverEligible: true,
    includeInBaseRefinance: true,
  },
];

export interface ResolveChargesParams {
  loans: LoanProfile[];
  selectedLoanIds: string[];
  existingLenderId: string;
  proposedLenderId: string;
  propertyState: string;
  costScenario: CostScenarioMode;
  separateMortgageInstruments: boolean;
  registry?: ChargeRegistryRecord[];
}

/**
 * Automatically selects, deduplicates, and computes LoanCharge[] from the central registry
 * without requiring manual entry.
 */
export function resolveChargesFromRegistry(
  params: ResolveChargesParams
): LoanCharge[] {
  const {
    loans,
    selectedLoanIds,
    existingLenderId,
    proposedLenderId,
    propertyState,
    costScenario,
    separateMortgageInstruments,
    registry = DEFAULT_CHARGES_REGISTRY,
  } = params;

  const targetLoans = loans.filter(
    (l) => !l.isArchived && selectedLoanIds.includes(l.id)
  );
  if (targetLoans.length === 0) return [];

  const hasSecuredLoan = targetLoans.some((l) => l.isSecured);
  const hasPersonalLoan = targetLoans.some((l) => l.category === 'personal');
  const homeLoans = targetLoans.filter((l) => l.category === 'home');
  const personalLoans = targetLoans.filter((l) => l.category === 'personal');

  const resolved: LoanCharge[] = [];

  const toLoanCharge = (
    rec: ChargeRegistryRecord,
    applicableLoanId: string
  ): LoanCharge => {
    let val =
      rec.calculationMethod === 'fixed' ? rec.fixedAmount : rec.percentageRate;

    if (costScenario === 'low_cost') {
      if (rec.waiverEligible) {
        val = 0;
      } else if (rec.illustrativeAmount !== undefined) {
        val = rec.illustrativeAmount;
      } else if (rec.illustrativeRate !== undefined) {
        val = rec.illustrativeRate;
      }
    } else if (costScenario === 'illustrative') {
      if (rec.calculationMethod === 'fixed' && rec.illustrativeAmount !== undefined) {
        val = rec.illustrativeAmount;
      } else if (
        rec.calculationMethod !== 'fixed' &&
        rec.illustrativeRate !== undefined
      ) {
        val = rec.illustrativeRate;
      }
    } else {
      // published_ceiling: keep published max fixedAmount / percentageRate
      val =
        rec.calculationMethod === 'fixed' ? rec.fixedAmount : rec.percentageRate;
    }

    const status =
      costScenario === 'low_cost' && rec.waiverEligible
        ? 'negotiated'
        : costScenario === 'illustrative' &&
          (rec.illustrativeRate !== undefined ||
            rec.illustrativeAmount !== undefined) &&
          rec.verificationStatus === 'published_max'
        ? 'illustrative'
        : rec.verificationStatus;

    return {
      id: `${rec.id}-${applicableLoanId}`,
      registryId: rec.id,
      name: rec.chargeName,
      category: rec.chargeCategory,
      payerGroup: rec.payerGroup,
      enabled: val > 0 || rec.verificationStatus === 'published_fixed',
      basis: rec.calculationMethod,
      value: val,
      minCharge: rec.minimumAmount,
      maxCharge: rec.maximumAmount,
      gstRate: rec.gstApplicable ? rec.gstPercentage : 0,
      frequency: rec.frequency,
      applicableLoanId,
      paidMode: 'upfront',
      isProvisional:
        status === 'illustrative' || status === 'verification_required',
      scope: rec.scope,
      verificationStatus: status,
      sourceUrl: rec.sourceUrl,
      lastVerifiedDate: rec.lastVerifiedDate,
      waiverEligible: rec.waiverEligible,
      applicabilityConditions: rec.applicabilityConditions,
    };
  };

  for (const rec of registry) {
    if (!rec.includeInBaseRefinance) continue;

    // 1. Existing lender exit / document charges
    if (
      rec.payerGroup === 'existing_exit_fee' &&
      rec.lenderId === existingLenderId
    ) {
      if (rec.loanCategory === 'home' && homeLoans.length === 0) continue;
      if (rec.scope === 'per_property' || rec.scope === 'per_application') {
        resolved.push(toLoanCharge(rec, 'all'));
      } else {
        for (const l of homeLoans.length > 0 ? homeLoans : targetLoans) {
          resolved.push(toLoanCharge(rec, l.id));
        }
      }
      continue;
    }

    // 2. Personal loan foreclosure (generic or lender-specific)
    if (rec.id === 'reg-gen-pl-foreclosure' && hasPersonalLoan) {
      for (const pl of personalLoans) {
        resolved.push(toLoanCharge(rec, pl.id));
      }
      continue;
    }

    // 3. Proposed lender onboarding fees
    if (rec.lenderId === proposedLenderId && rec.payerGroup === 'lender_fee') {
      if (rec.loanCategory === 'home' && homeLoans.length === 0) continue;
      if (rec.loanCategory === 'topup' && !hasPersonalLoan) continue;

      if (rec.loanCategory === 'topup') {
        for (const pl of personalLoans) {
          resolved.push(toLoanCharge(rec, pl.id));
        }
      } else if (
        rec.scope === 'per_mortgage_instrument' &&
        separateMortgageInstruments &&
        homeLoans.length > 1
      ) {
        for (const hl of homeLoans) {
          resolved.push(toLoanCharge(rec, hl.id));
        }
      } else {
        resolved.push(toLoanCharge(rec, 'all'));
      }
      continue;
    }

    // 4. State statutory charges (only when secured / property-backed)
    if (
      rec.lenderId === 'state' &&
      rec.state === propertyState &&
      (hasSecuredLoan || hasPersonalLoan)
    ) {
      if (
        rec.scope === 'per_mortgage_instrument' &&
        separateMortgageInstruments &&
        homeLoans.length > 1
      ) {
        for (const hl of homeLoans) {
          resolved.push(toLoanCharge(rec, hl.id));
        }
      } else {
        resolved.push(toLoanCharge(rec, 'all'));
      }
    }
  }

  // Fallback for non-Karnataka states if user selects another state
  if (propertyState !== 'karnataka' && (hasSecuredLoan || hasPersonalLoan)) {
    resolved.push({
      id: `reg-${propertyState}-modt-est`,
      name: `${propertyState.toUpperCase()} MODT / Stamp Duty (Editable Estimate)`,
      category: 'stamp_duty',
      payerGroup: 'government_fee',
      enabled: true,
      basis: 'pct_outstanding',
      value: costScenario === 'low_cost' ? 0.2 : 0.5,
      gstRate: 0,
      frequency: 'one_time',
      applicableLoanId: 'all',
      paidMode: 'upfront',
      isProvisional: true,
      scope: 'per_mortgage_instrument',
      verificationStatus: 'verification_required',
      applicabilityConditions:
        'State-specific stamp duty varies; verify with local Sub-Registrar.',
    });
  }

  return resolved;
}
