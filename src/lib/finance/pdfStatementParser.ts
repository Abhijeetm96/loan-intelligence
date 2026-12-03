import { calculateEMI, calculateRequiredTenure } from './core';
import type { LoanCategory, LoanProfile, RateType } from './types';

export interface ParsedPdfLoanResult {
  lender: string;
  loanCategory: LoanCategory;
  accountNumber?: string;
  loanName: string;
  originalAmount?: number;
  outstandingPrincipal?: number;
  currentRate?: number;
  currentEmi?: number;
  originalTenureMonths?: number;
  remainingTenureMonths?: number;
  emisPaid?: number;
  rateType: RateType;
  benchmark?: string;
  lenderProjectedInterest?: number;
  commencementDate?: string;
  matchedFields: string[];
  warnings: string[];
  rawTextPreview: string;
}

const LENDER_PATTERNS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /LIC\s+HOUSING\s+FINANCE|LICHFL/i, name: 'LIC Housing Finance' },
  { pattern: /BAJAJ\s+HOUSING\s+FINANCE|BHFL/i, name: 'Bajaj Housing Finance' },
  { pattern: /BAJAJ\s+FINANCE|BFL/i, name: 'Bajaj Finance' },
  { pattern: /HDFC\s+BANK|HDFC\s+LTD/i, name: 'HDFC Bank' },
  { pattern: /STATE\s+BANK\s+OF\s+INDIA|SBI\b/i, name: 'State Bank of India' },
  { pattern: /ICICI\s+BANK/i, name: 'ICICI Bank' },
  { pattern: /AXIS\s+BANK/i, name: 'Axis Bank' },
  { pattern: /KOTAK\s+MAHINDRA/i, name: 'Kotak Mahindra Bank' },
  { pattern: /PNB\s+HOUSING/i, name: 'PNB Housing Finance' },
  { pattern: /TATA\s+CAPITAL/i, name: 'Tata Capital' },
];

function parseIndianNumber(raw: string): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/[₹,\s]/g, '').replace(/^(Rs\.?|INR)/i, '');
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function matchAmountAfterLabels(text: string, labels: RegExp[]): number | undefined {
  for (const label of labels) {
    const combined = new RegExp(
      `${label.source}[\\s:\\-–]*(?:Rs\\.?|INR|₹)?\\s*([\\d,]+(?:\\.\\d{1,2})?)`,
      'i'
    );
    const m = text.match(combined);
    if (m && m[1]) {
      const val = parseIndianNumber(m[1]);
      if (val !== undefined) return val;
    }
  }
  return undefined;
}

function matchRateAfterLabels(text: string, labels: RegExp[]): number | undefined {
  for (const label of labels) {
    const combined = new RegExp(
      `${label.source}[\\s:\\-–]*(\\d{1,2}(?:\\.\\d{1,2})?)\\s*%?`,
      'i'
    );
    const m = text.match(combined);
    if (m && m[1]) {
      const val = Number(m[1]);
      if (Number.isFinite(val) && val > 0 && val < 45) return val;
    }
  }
  return undefined;
}

function matchMonthsAfterLabels(text: string, labels: RegExp[]): number | undefined {
  for (const label of labels) {
    const combined = new RegExp(
      `${label.source}[\\s:\\-–]*(\\d{1,3})\\s*(months?|mos|m|years?|yrs|y)?`,
      'i'
    );
    const m = text.match(combined);
    if (m && m[1]) {
      const num = Number(m[1]);
      if (!Number.isFinite(num) || num <= 0) continue;
      const unit = (m[2] || '').toLowerCase();
      if (unit.startsWith('y')) return num * 12;
      return num;
    }
  }
  return undefined;
}

/**
 * Parses extracted text from an Indian loan statement / sanction letter PDF.
 * Runs 100% locally in memory.
 */
export function parseLoanStatementText(text: string): ParsedPdfLoanResult {
  const normalized = text.replace(/\s+/g, ' ').trim();
  const matchedFields: string[] = [];
  const warnings: string[] = [];

  if (normalized.length < 25) {
    warnings.push(
      'Very little selectable text found in this PDF. It may be a scanned image; please enter details manually.'
    );
  }

  // 1. Lender
  let lender = 'Detected Lender';
  for (const lp of LENDER_PATTERNS) {
    if (lp.pattern.test(normalized)) {
      lender = lp.name;
      matchedFields.push('Lender');
      break;
    }
  }

  // 2. Category
  let loanCategory: LoanCategory = 'home';
  if (/top[\s-]?up/i.test(normalized)) {
    loanCategory = 'topup';
  } else if (/personal\s+loan/i.test(normalized)) {
    loanCategory = 'personal';
  } else if (/loan\s+against\s+property|\bLAP\b/i.test(normalized)) {
    loanCategory = 'lap';
  } else if (/car\s+loan|auto\s+loan|vehicle\s+loan/i.test(normalized)) {
    loanCategory = 'car';
  } else if (/education\s+loan/i.test(normalized)) {
    loanCategory = 'education';
  } else if (/business\s+loan/i.test(normalized)) {
    loanCategory = 'business';
  } else if (/gold\s+loan/i.test(normalized)) {
    loanCategory = 'gold';
  } else if (/housing\s+loan|home\s+loan/i.test(normalized)) {
    loanCategory = 'home';
  }

  // 3. Account Number
  const acctMatch = normalized.match(
    /(?:Loan\s+(?:Account|A\/c|Ref(?:erence)?)\s*(?:No\.?|Number|#)|Account\s+Number|Sanction\s+No\.?)[\s:\-–]*([A-Z0-9\-\/]{5,24})/i
  );
  const accountNumber = acctMatch?.[1];
  if (accountNumber) matchedFields.push('Account Number');

  // 4. Amounts
  const originalAmount = matchAmountAfterLabels(normalized, [
    /Sanctioned\s+Amount/,
    /Loan\s+Sanctioned/,
    /Original\s+Loan\s+Amount/,
    /Loan\s+Amount/,
    /Disbursed\s+Amount/,
    /Principal\s+Sanctioned/,
  ]);
  if (originalAmount) matchedFields.push('Sanctioned Amount');

  const outstandingPrincipal = matchAmountAfterLabels(normalized, [
    /Principal\s+Outstanding/,
    /Outstanding\s+Principal/,
    /Current\s+Principal\s+Balance/,
    /Closing\s+Principal/,
    /Outstanding\s+Balance/,
    /Balance\s+Principal/,
    /POS\b/,
  ]);
  if (outstandingPrincipal) matchedFields.push('Outstanding Principal');

  const currentEmi = matchAmountAfterLabels(normalized, [
    /Current\s+EMI/,
    /Monthly\s+EMI/,
    /Instalment\s+Amount/,
    /Installment\s+Amount/,
    /EMI\s+Amount/,
    /\bEMI\b/,
  ]);
  if (currentEmi) matchedFields.push('EMI');

  const lenderProjectedInterest = matchAmountAfterLabels(normalized, [
    /Future\s+Interest/,
    /Remaining\s+Interest/,
    /Total\s+Interest\s+Payable/,
  ]);
  if (lenderProjectedInterest) matchedFields.push('Future Interest');

  // 5. Interest Rate
  const currentRate = matchRateAfterLabels(normalized, [
    /Current\s+(?:Interest\s+)?Rate/,
    /Applicable\s+ROI/,
    /Rate\s+of\s+Interest/,
    /Interest\s+Rate/,
    /\bROI\b/,
  ]);
  if (currentRate) matchedFields.push('Interest Rate');

  // 6. Tenure & EMIs Paid
  const originalTenureMonths = matchMonthsAfterLabels(normalized, [
    /Original\s+Tenure/,
    /Sanctioned\s+Tenure/,
    /Total\s+Tenure/,
    /Loan\s+Tenure/,
    /Repayment\s+Tenure/,
  ]);
  if (originalTenureMonths) matchedFields.push('Original Tenure');

  let remainingTenureMonths = matchMonthsAfterLabels(normalized, [
    /Remaining\s+Tenure/,
    /Balance\s+Tenure/,
    /Remaining\s+Instalments/,
    /Balance\s+Instalments/,
    /Future\s+Instalments/,
  ]);
  if (remainingTenureMonths) matchedFields.push('Remaining Tenure');

  const emisPaid = matchMonthsAfterLabels(normalized, [
    /EMIs?\s+Paid/,
    /Instalments?\s+Paid/,
    /Installments?\s+Paid/,
  ]);
  if (emisPaid !== undefined) matchedFields.push('EMIs Paid');

  // 7. Rate Type & Benchmark
  const rateType: RateType = /fixed\s+rate/i.test(normalized)
    ? 'fixed'
    : 'floating';
  let benchmark: string | undefined;
  const bmMatch = normalized.match(/\b(REPO|RLLR|EBLR|MCLR|PLR|LHPLR|BPLR)\b/i);
  if (bmMatch) benchmark = bmMatch[1].toUpperCase();

  // Derive missing tenure or EMI if possible
  if (!remainingTenureMonths && originalTenureMonths && emisPaid !== undefined) {
    remainingTenureMonths = Math.max(1, originalTenureMonths - emisPaid);
  }
  if (!remainingTenureMonths && outstandingPrincipal && currentRate && currentEmi) {
    const req = calculateRequiredTenure(
      outstandingPrincipal,
      currentRate,
      currentEmi
    );
    if (req.months) remainingTenureMonths = req.months;
  }

  let finalEmi = currentEmi;
  if (!finalEmi && outstandingPrincipal && currentRate && remainingTenureMonths) {
    finalEmi = Math.round(
      calculateEMI(outstandingPrincipal, currentRate, remainingTenureMonths)
    );
  }

  const categoryTitle =
    loanCategory === 'home'
      ? 'Home Loan'
      : loanCategory === 'personal'
      ? 'Personal Loan'
      : loanCategory === 'topup'
      ? 'Top-Up Loan'
      : loanCategory === 'lap'
      ? 'Loan Against Property'
      : `${loanCategory.toUpperCase()} Loan`;

  const loanName = accountNumber
    ? `${lender} ${categoryTitle} (${accountNumber.slice(-4)})`
    : `${lender} ${categoryTitle}`;

  if (!outstandingPrincipal && !originalAmount) {
    warnings.push(
      'Could not automatically detect loan principal amounts. Please verify and enter manually.'
    );
  }

  return {
    lender,
    loanCategory,
    accountNumber,
    loanName,
    originalAmount,
    outstandingPrincipal: outstandingPrincipal ?? originalAmount,
    currentRate,
    currentEmi: finalEmi,
    originalTenureMonths: originalTenureMonths ?? remainingTenureMonths,
    remainingTenureMonths,
    emisPaid,
    rateType,
    benchmark,
    lenderProjectedInterest,
    matchedFields,
    warnings,
    rawTextPreview: normalized.slice(0, 500),
  };
}

export function parsedPdfToLoanProfile(parsed: ParsedPdfLoanResult): LoanProfile {
  const originalAmount = parsed.originalAmount || parsed.outstandingPrincipal || 1_000_000;
  const outstandingPrincipal = parsed.outstandingPrincipal || originalAmount;
  const currentRate = parsed.currentRate || 8.5;
  const remainingTenureMonths = parsed.remainingTenureMonths || 180;
  const originalTenureMonths = parsed.originalTenureMonths || remainingTenureMonths;
  const currentEmi =
    parsed.currentEmi ||
    Math.round(calculateEMI(outstandingPrincipal, currentRate, remainingTenureMonths));

  return {
    id: `loan-${Date.now()}`,
    name: parsed.loanName,
    category: parsed.loanCategory,
    lender: parsed.lender,
    originalAmount,
    originalRate: currentRate,
    currentRate,
    originalTenureMonths,
    commencementDate: new Date().toISOString().slice(0, 10),
    emisPaid: parsed.emisPaid ?? Math.max(0, originalTenureMonths - remainingTenureMonths),
    currentEmi,
    outstandingPrincipal,
    remainingTenureMonths,
    interestMethod: 'reducing',
    rateType: parsed.rateType,
    isSecured: parsed.loanCategory !== 'personal',
    foreclosureFeePercent: parsed.loanCategory === 'personal' ? 3 : 0,
    partPrepaymentAllowed: true,
    benchmark: parsed.benchmark,
    emiProvenance: parsed.matchedFields.includes('EMI') ? 'lender' : 'calculated',
    outstandingProvenance: parsed.matchedFields.includes('Outstanding Principal')
      ? 'lender'
      : 'manual',
    tenureProvenance: parsed.matchedFields.includes('Remaining Tenure')
      ? 'lender'
      : 'calculated',
    lenderProjectedInterest: parsed.lenderProjectedInterest,
    notes: parsed.accountNumber
      ? `Imported from PDF statement (Account: ${parsed.accountNumber})`
      : 'Imported from PDF statement',
  };
}
