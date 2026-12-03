export type LoanCategory =
  | 'home'
  | 'personal'
  | 'car'
  | 'education'
  | 'business'
  | 'lap'
  | 'gold'
  | 'topup'
  | 'credit_card'
  | 'other';

export type InterestMethod = 'reducing' | 'flat';
export type RateType = 'floating' | 'fixed';
export type DataProvenance = 'lender' | 'manual' | 'calculated';

export interface LoanProfile {
  id: string;
  name: string;
  category: LoanCategory;
  lender: string;
  originalAmount: number;
  originalRate: number;
  currentRate: number;
  originalTenureMonths: number;
  commencementDate: string; // YYYY-MM-DD
  firstEmiDate?: string; // YYYY-MM-DD
  emisPaid: number;
  currentEmi: number;
  outstandingPrincipal: number;
  remainingTenureMonths: number;
  interestMethod: InterestMethod;
  rateType: RateType;
  isSecured: boolean;
  collateralName?: string;
  foreclosureFeePercent: number;
  partPrepaymentAllowed: boolean;
  partPrepaymentConditions?: string;
  foreclosureConditions?: string;
  benchmark?: string;
  spread?: number;
  resetFrequencyMonths?: number;
  // Provenance & manual overrides
  emiProvenance: DataProvenance;
  outstandingProvenance: DataProvenance;
  tenureProvenance: DataProvenance;
  lenderForeclosureAmount?: number;
  lenderProjectedInterest?: number;
  isArchived?: boolean;
  isDemo?: boolean;
  notes?: string;
}

export type ChargeBasis = 'fixed' | 'pct_outstanding' | 'pct_sanctioned' | 'custom';
export type ChargeFrequency = 'one_time' | 'recurring_annual' | 'recurring_monthly';

export type ChargeVerificationStatus =
  | 'published_fixed'
  | 'published_max'
  | 'statutory'
  | 'illustrative'
  | 'negotiated'
  | 'actual_quote'
  | 'verification_required';

export type ChargeScope =
  | 'per_loan_account'
  | 'per_property'
  | 'per_mortgage_instrument'
  | 'per_application'
  | 'per_document_request'
  | 'per_disbursement';

export type CostScenarioMode = 'low_cost' | 'illustrative' | 'published_ceiling';

export type ChargePayerGroup =
  | 'lender_fee'
  | 'government_fee'
  | 'existing_exit_fee'
  | 'other_expense';

export interface ChargeRegistryRecord {
  id: string;
  lenderId: string; // e.g. 'bhfl', 'lichfl', 'generic' or 'state'
  loanCategory: LoanCategory | 'all';
  state: string; // 'all' | 'karnataka' | 'other'
  chargeName: string;
  chargeCategory: LoanCharge['category'];
  payerGroup: ChargePayerGroup;
  calculationMethod: ChargeBasis;
  calculationBase: 'outstanding' | 'sanctioned' | 'secured_amount' | 'custom';
  fixedAmount: number;
  percentageRate: number;
  illustrativeAmount?: number;
  illustrativeRate?: number;
  minimumAmount?: number;
  maximumAmount?: number;
  gstApplicable: boolean;
  gstPercentage: number;
  effectiveDate: string;
  expiryDate?: string;
  sourceUrl: string;
  lastVerifiedDate: string;
  verificationStatus: ChargeVerificationStatus;
  applicabilityConditions: string;
  refundable: boolean;
  frequency: ChargeFrequency;
  scope: ChargeScope;
  waiverEligible: boolean;
  includeInBaseRefinance: boolean; // false for late-payment, bounce, future rate-switching
  notes?: string;
}

export interface LoanCharge {
  id: string;
  registryId?: string;
  name: string;
  category:
    | 'processing'
    | 'origination'
    | 'legal_valuation'
    | 'stamp_duty'
    | 'registration'
    | 'foreclosure'
    | 'documentation'
    | 'insurance'
    | 'broken_period'
    | 'other';
  payerGroup?: ChargePayerGroup;
  enabled: boolean;
  basis: ChargeBasis;
  value: number; // INR if fixed, % if percentage
  customBase?: number;
  minCharge?: number;
  maxCharge?: number;
  gstRate: number; // e.g., 18 for 18%
  frequency: ChargeFrequency;
  applicableLoanId?: string; // 'all' or specific loan id
  paidMode: 'upfront' | 'financed';
  isProvisional?: boolean;
  scope?: ChargeScope;
  verificationStatus?: ChargeVerificationStatus;
  sourceUrl?: string;
  lastVerifiedDate?: string;
  userOverride?: boolean;
  waiverEligible?: boolean;
  applicabilityConditions?: string;
}

export interface ComputedCharge {
  charge: LoanCharge;
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
}

export interface FeesBreakdown {
  items: ComputedCharge[];
  totalUpfront: number;
  totalFinanced: number;
  totalRecurringAnnual: number;
  totalRecurringMonthly: number;
  totalOneTime: number;
  totalGst: number;
  byPayerGroup: {
    lenderFees: number;
    governmentFees: number;
    existingExitFees: number;
    otherExpenses: number;
  };
}

export type RefinanceStrategy =
  | 'maintain_tenure_reduce_emi' // A
  | 'maintain_emi_reduce_tenure' // B
  | 'custom_emi' // C
  | 'custom_tenure' // D
  | 'consolidate_all' // E
  | 'refinance_selected' // F
  | 'redirect_household_emi' // G
  | 'internal_rate_reduction'; // H

export interface ProposedLoanOffer {
  loanId: string; // matches existing loan or 'consolidated'
  newLender: string;
  proposedRate: number;
  proposedTenureMonths: number;
  proposedEmi?: number;
  rateType: RateType;
  isSecured?: boolean;
  benchmark?: string;
  spread?: number;
  promoRate?: number;
  promoDurationMonths?: number;
  internalRetentionRate?: number; // for strategy H
  internalConversionFee?: number;
}

export interface AmortisationRow {
  installmentNumber: number;
  date: string; // YYYY-MM
  financialYear: string; // e.g., FY 2026-27
  openingBalance: number;
  annualRate: number;
  scheduledEmi: number;
  principalComponent: number;
  interestComponent: number;
  additionalPrepayment: number;
  applicableCharges: number;
  closingBalance: number;
  cumulativePrincipal: number;
  cumulativeInterest: number;
  negativeAmortisation?: boolean;
}

export interface YearlyAmortisationSummary {
  financialYear: string;
  openingBalance: number;
  totalEmi: number;
  totalPrincipal: number;
  totalInterest: number;
  totalPrepayment: number;
  totalCharges: number;
  closingBalance: number;
  rows: AmortisationRow[];
}

export interface RefinancingResult {
  hasSelection: boolean;
  missingOfferLoanIds: string[];
  collateralConvertedLoanIds: string[];
  scheduleIncomplete: boolean;
  hasNegativeAmortisation: boolean;
  existingTotalPrincipal: number;
  existingTotalEmi: number;
  existingRemainingTenureMonths: number;
  existingFutureInterest: number;
  existingTotalOutflow: number;
  proposedPrincipalWithFinancedFees: number;
  proposedTotalEmi: number;
  proposedTenureMonths: number;
  proposedFutureInterest: number;
  totalUpfrontCharges: number;
  totalFinancedCharges: number;
  totalRecurringCharges: number;
  totalRefinancingExpenses: number;
  monthlyEmiSavings: number;
  monthsSaved: number;
  grossInterestSavings: number;
  redirectedExtraSavings: number;
  netLifetimeSavings: number;
  npvSavings: number;
  totalProposedOutflow: number;
  simplePaybackMonths: number | null;
  economicBreakEvenMonths: number | null;
  existingDebtFreeDate: string;
  proposedDebtFreeDate: string;
  additionalCollateralExposure: number;
  existingSchedule: AmortisationRow[];
  proposedSchedule: AmortisationRow[];
  perLoanComparison: Array<{
    loanId: string;
    loanName: string;
    existingRate: number;
    proposedRate: number;
    existingEmi: number;
    proposedEmi: number;
    existingInterest: number;
    proposedInterest: number;
    grossSavings: number;
    allocatedCharges: number;
    netSavings: number;
  }>;
}

export interface PrepaymentConfig {
  mode: 'reduce_tenure' | 'reduce_emi';
  lumpSumAmount: number;
  lumpSumMonth: number;
  monthlyExtra: number;
  quarterlyExtra: number;
  annualExtra: number;
  annualStepUpPercent: number;
  salaryIncrementPercent: number;
  irregularPrepayments: Array<{ month: number; amount: number }>;
  penaltyPercent: number;
}

export interface PrepaymentResult {
  baselineInterest: number;
  revisedInterest: number;
  interestSaved: number;
  prepaymentPenalties: number;
  netSavings: number;
  baselineMonths: number;
  revisedMonths: number;
  monthsSaved: number;
  baselineDebtFreeDate: string;
  revisedDebtFreeDate: string;
  revisedEmi: number;
  baselineSchedule: AmortisationRow[];
  revisedSchedule: AmortisationRow[];
}

export type DebtStrategy = 'avalanche' | 'snowball' | 'highest_emi' | 'custom';

export interface StressTestConfig {
  existingRateDelta: number;
  proposedRateDelta: number;
  delayMonths: number;
  impactMode: 'emi' | 'tenure' | 'both';
  futureResets: Array<{ month: number; delta: number }>;
}

export interface PropertyLTVInput {
  marketValue: number;
  assessedValue: number;
  existingSecuredDebt: number;
  proposedSecuredDebt: number;
  maxLtvPercent: number;
  additionalTopUp: number;
  financedCharges: number;
}

export interface PropertyLTVResult {
  currentLtvPercent: number;
  proposedLtvPercent: number;
  maxEligibleBorrowing: number;
  minPropertyValueRequired: number;
  fundingShortfall: number;
  remainingCapacity: number;
  propertyEquity: number;
  additionalCollateralExposure: number;
  exceedsMaxLtv: boolean;
}

export interface AffordabilityInput {
  monthlyTakeHome: number;
  otherIncome: number;
  essentialExpenses: number;
  existingEmis: number;
  otherObligations: number;
  emergencyFundBalance: number;
  monthlySavingsTarget: number;
  maxDebtServiceRatioPercent: number;
  assumedRate: number;
  assumedTenureMonths: number;
  incomeShockPercent: number;
  expenseShockPercent: number;
}

export interface AffordabilityResult {
  totalIncome: number;
  stressedIncome: number;
  stressedExpenses: number;
  emiToIncomePercent: number;
  foirPercent: number;
  disposableIncome: number;
  monthlySurplus: number;
  maxAffordableEmi: number;
  estimatedAffordableLoan: number;
  emergencyFundMonths: number;
  threeMonthRequirement: number;
  sixMonthRequirement: number;
}

export type ChecklistStatus = 'pending' | 'verified' | 'concern' | 'na';

export interface DueDiligenceItem {
  id: string;
  title: string;
  category: string;
  description: string;
  status: ChecklistStatus;
  notes: string;
}

export interface SavedScenario {
  id: string;
  name: string;
  createdAt: string;
  strategy: RefinanceStrategy;
  selectedLoanIds: string[];
  discountRate: number;
  feeMode: 'upfront' | 'financed' | 'mixed';
  summary: {
    monthlyEmi: number;
    remainingTenureMonths: number;
    totalInterest: number;
    upfrontCharges: number;
    totalCashOutflow: number;
    netSavings: number;
    npvSavings: number;
    securedDebt: number;
    debtFreeDate: string;
  };
}

export interface SmartInsight {
  id: string;
  severity: 'positive' | 'warning' | 'negative' | 'info';
  title: string;
  description: string;
  metric?: string;
}
