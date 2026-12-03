'use client';

import React, { useState } from 'react';
import {
  Home,
  User,
  Car,
  GraduationCap,
  Briefcase,
  Building2,
  Coins,
  PlusCircle,
  FileUp,
  Keyboard,
  ArrowLeft,
  ArrowRight,
  Check,
  AlertTriangle,
} from 'lucide-react';
import {
  calculateEMI,
  calculateRequiredTenure,
  formatINR,
  formatTenure,
  parseLoanStatementText,
  parsedPdfToLoanProfile,
  type LoanCategory,
  type LoanProfile,
} from '@/lib/finance';
import { extractTextFromPdfFile } from '@/lib/pdfExtract';
import { Badge, Button, Card, CardBody, CardHeader, InputField } from '@/components/ui/primitives';

const LOAN_TYPES: Array<{
  id: LoanCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home Loan', icon: Home },
  { id: 'personal', label: 'Personal Loan', icon: User },
  { id: 'car', label: 'Car Loan', icon: Car },
  { id: 'topup', label: 'Home Top-Up', icon: PlusCircle },
  { id: 'lap', label: 'Loan Against Property', icon: Building2 },
  { id: 'education', label: 'Education Loan', icon: GraduationCap },
  { id: 'business', label: 'Business Loan', icon: Briefcase },
  { id: 'gold', label: 'Gold Loan', icon: Coins },
];

export function OnboardingWizard({
  onComplete,
  onCancel,
}: {
  onComplete: (loan: LoanProfile) => void;
  onCancel?: () => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [category, setCategory] = useState<LoanCategory>('home');
  const [loanKind, setLoanKind] = useState<'existing' | 'new'>('existing');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [matchedFields, setMatchedFields] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);

  // Essential fields
  const [lender, setLender] = useState('');
  const [loanName, setLoanName] = useState('');
  const [amount, setAmount] = useState<string>('5000000');
  const [rate, setRate] = useState<string>('8.5');
  const [knowBy, setKnowBy] = useState<'tenure' | 'emi'>('tenure');
  const [tenureMonths, setTenureMonths] = useState<string>('240');
  const [emiInput, setEmiInput] = useState<string>('43391');

  const numAmount = Math.max(0, Number(amount) || 0);
  const numRate = Math.max(0, Number(rate) || 0);
  const numTenure = Math.max(1, Number(tenureMonths) || 1);
  const numEmi = Math.max(0, Number(emiInput) || 0);

  // Automatic calculation of missing value
  const calculatedEmi =
    knowBy === 'tenure' || loanKind === 'new'
      ? Math.round(calculateEMI(numAmount, numRate, numTenure))
      : numEmi;

  const tenureCalc =
    knowBy === 'emi' && loanKind === 'existing'
      ? calculateRequiredTenure(numAmount, numRate, numEmi)
      : { months: numTenure, negativeAmortisation: false };

  const effectiveTenure = tenureCalc.months ?? numTenure;

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfLoading(true);
    setWarnings([]);
    try {
      const text = await extractTextFromPdfFile(file);
      const parsed = parseLoanStatementText(text);
      const profile = parsedPdfToLoanProfile(parsed);
      setCategory(profile.category);
      setLender(profile.lender !== 'Detected Lender' ? profile.lender : '');
      setLoanName(profile.name);
      setAmount(
        parsed.outstandingPrincipal ? String(parsed.outstandingPrincipal) : ''
      );
      setRate(parsed.currentRate ? String(parsed.currentRate) : '');
      if (parsed.remainingTenureMonths) {
        setKnowBy('tenure');
        setTenureMonths(String(parsed.remainingTenureMonths));
      } else if (parsed.currentEmi) {
        setKnowBy('emi');
        setEmiInput(String(parsed.currentEmi));
      }
      setMatchedFields(parsed.matchedFields);
      setWarnings(parsed.warnings);
      setStep(3);
    } catch {
      setWarnings([
        'Could not read this PDF. Please check that it is not password-protected or enter details manually.',
      ]);
    } finally {
      setPdfLoading(false);
      e.target.value = '';
    }
  };

  const handleFinish = () => {
    if (numAmount <= 0 || tenureCalc.negativeAmortisation) return;
    const defaultLabel =
      LOAN_TYPES.find((t) => t.id === category)?.label || 'Loan';
    const finalName =
      loanName.trim() ||
      (lender.trim() ? `${lender.trim()} ${defaultLabel}` : defaultLabel);

    const profile: LoanProfile = {
      id: `loan-${Date.now()}`,
      name: finalName,
      category,
      lender: lender.trim() || 'Not specified',
      originalAmount: numAmount,
      originalRate: numRate,
      currentRate: numRate,
      originalTenureMonths: effectiveTenure,
      commencementDate: new Date().toISOString().slice(0, 10),
      emisPaid: 0,
      currentEmi: calculatedEmi,
      outstandingPrincipal: numAmount,
      remainingTenureMonths: effectiveTenure,
      interestMethod: 'reducing',
      rateType: category === 'personal' || category === 'car' ? 'fixed' : 'floating',
      isSecured: category !== 'personal',
      foreclosureFeePercent: category === 'personal' ? 3 : 0,
      partPrepaymentAllowed: true,
      emiProvenance:
        knowBy === 'emi' && loanKind === 'existing' ? 'manual' : 'calculated',
      outstandingProvenance: matchedFields.includes('Outstanding Principal')
        ? 'lender'
        : 'manual',
      tenureProvenance:
        knowBy === 'tenure' || loanKind === 'new' ? 'manual' : 'calculated',
    };
    onComplete(profile);
  };

  return (
    <Card className="max-w-2xl mx-auto border-[#14532D]/30">
      <CardHeader
        title={`Add a Loan — Step ${step} of 3`}
        subtitle={
          step === 1
            ? 'What kind of loan is this?'
            : step === 2
            ? 'How would you like to add your details?'
            : 'Enter only the essentials — we calculate the rest automatically'
        }
        action={
          onCancel && (
            <Button variant="ghost" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          )
        }
      />

      <CardBody className="space-y-5">
        {step === 1 && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {LOAN_TYPES.map((t) => {
                const Icon = t.icon;
                const active = category === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCategory(t.id)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer min-h-20 flex flex-col justify-between ${
                      active
                        ? 'border-[#14532D] bg-[#14532D]/10 text-[#14532D] dark:border-[#22C55E] dark:text-[#22C55E]'
                        : 'border-[var(--border-color)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-xs font-semibold mt-2">{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end">
              <Button onClick={() => setStep(2)}>
                Continue <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="p-5 rounded-2xl border-2 border-dashed border-[#14532D]/40 bg-[#14532D]/[0.03] hover:bg-[#14532D]/[0.06] cursor-pointer flex flex-col gap-2 transition-colors">
                <FileUp className="w-6 h-6 text-[#14532D] dark:text-[#22C55E]" />
                <div className="text-sm font-semibold">
                  {pdfLoading ? 'Reading PDF…' : 'Upload Loan Statement PDF'}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Automatically reads balance, rate, and EMI. Processed 100% on your
                  device.
                </p>
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  disabled={pdfLoading}
                  onChange={handlePdfUpload}
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setMatchedFields([]);
                  setWarnings([]);
                  setStep(3);
                }}
                className="p-5 rounded-2xl border border-[var(--border-color)] hover:border-[#14532D] hover:bg-[var(--bg-subtle)]/50 text-left flex flex-col gap-2 cursor-pointer transition-colors"
              >
                <Keyboard className="w-6 h-6 text-[#334155] dark:text-slate-300" />
                <div className="text-sm font-semibold">Enter Details Manually</div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Takes under 30 seconds — just enter amount, interest rate, and EMI or
                  time left.
                </p>
              </button>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            {matchedFields.length > 0 && (
              <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-xs space-y-1.5">
                <div className="font-semibold text-emerald-800 dark:text-emerald-300">
                  Extracted from your PDF — please verify before saving:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {matchedFields.map((m) => (
                    <Badge key={m} variant="positive">
                      {m}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {warnings.map((w, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}

            <div className="inline-flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-1 text-xs">
              <button
                type="button"
                onClick={() => setLoanKind('existing')}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  loanKind === 'existing'
                    ? 'bg-[var(--bg-surface)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Existing Loan
              </button>
              <button
                type="button"
                onClick={() => setLoanKind('new')}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  loanKind === 'new'
                    ? 'bg-[var(--bg-surface)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                New Loan
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <InputField
                label={
                  loanKind === 'existing'
                    ? 'Amount you still owe (₹)'
                    : 'Loan amount (₹)'
                }
                type="number"
                inputMode="numeric"
                placeholder="e.g. 5000000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <InputField
                label="Current interest rate (% per year)"
                type="number"
                inputMode="decimal"
                step={0.05}
                placeholder="e.g. 8.50"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
            </div>

            {loanKind === 'existing' && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--text-secondary)]">
                  Which do you know? (We calculate the other automatically)
                </div>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setKnowBy('tenure')}
                    className={`px-3 py-2 rounded-xl border cursor-pointer ${
                      knowBy === 'tenure'
                        ? 'border-[#14532D] bg-[#14532D]/10 font-semibold'
                        : 'border-[var(--border-color)]'
                    }`}
                  >
                    Time left to repay (months)
                  </button>
                  <button
                    type="button"
                    onClick={() => setKnowBy('emi')}
                    className={`px-3 py-2 rounded-xl border cursor-pointer ${
                      knowBy === 'emi'
                        ? 'border-[#14532D] bg-[#14532D]/10 font-semibold'
                        : 'border-[var(--border-color)]'
                    }`}
                  >
                    Monthly EMI (₹)
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {knowBy === 'tenure' || loanKind === 'new' ? (
                <InputField
                  label={
                    loanKind === 'existing'
                      ? 'Time left to repay (months)'
                      : 'Repayment period (months)'
                  }
                  type="number"
                  inputMode="numeric"
                  placeholder="e.g. 240"
                  value={tenureMonths}
                  onChange={(e) => setTenureMonths(e.target.value)}
                  hint={formatTenure(numTenure)}
                />
              ) : (
                <InputField
                  label="Current Monthly EMI (₹)"
                  type="number"
                  inputMode="numeric"
                  placeholder="e.g. 52930"
                  value={emiInput}
                  onChange={(e) => setEmiInput(e.target.value)}
                />
              )}

              <InputField
                label="Lender Name (Optional)"
                placeholder="e.g. LIC Housing Finance, SBI, HDFC"
                value={lender}
                onChange={(e) => setLender(e.target.value)}
              />
            </div>

            {tenureCalc.negativeAmortisation ? (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 text-xs text-[#DC2626]">
                Your monthly payment is too low to cover the interest. Your debt
                could increase instead of decrease. Please enter a higher EMI.
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] text-xs flex flex-wrap items-center justify-between gap-2">
                <span>
                  Calculated Monthly EMI:{' '}
                  <strong className="text-sm">{formatINR(calculatedEmi)}</strong>
                </span>
                <span>
                  Time left: <strong>{formatTenure(effectiveTenure)}</strong>
                </span>
              </div>
            )}

            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setStep(2)}>
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button
                onClick={handleFinish}
                disabled={numAmount <= 0 || tenureCalc.negativeAmortisation}
              >
                <Check className="w-4 h-4" /> Save Loan
              </Button>
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}
