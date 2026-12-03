'use client';

import React, { useState } from 'react';
import {
  Plus,
  Copy,
  Archive,
  Trash2,
  Edit3,
  AlertTriangle,
  Shield,
  ShieldOff,
  Check,
  X,
  FileUp,
  Sparkles,
} from 'lucide-react';
import { useLoanStore } from '@/store/useLoanStore';
import {
  calculateEMI,
  calculateOutstandingBalance,
  formatINR,
  formatINRCompact,
  formatPercent,
  formatTenure,
  parseLoanStatementText,
  parsedPdfToLoanProfile,
  type DataProvenance,
  type LoanCategory,
  type LoanProfile,
} from '@/lib/finance';
import { extractTextFromPdfFile } from '@/lib/pdfExtract';
import { OnboardingWizard } from './OnboardingWizard';
import { AmortisationModule } from './AmortisationModule';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  InputField,
  PageHeader,
  SelectField,
} from '@/components/ui/primitives';

function createBlankLoan(): LoanProfile {
  const amt = 1_000_000;
  const rate = 9.0;
  const tenure = 120;
  return {
    id: `loan-${Date.now()}`,
    name: 'New Loan',
    category: 'home',
    lender: 'Bank / NBFC',
    originalAmount: amt,
    originalRate: rate,
    currentRate: rate,
    originalTenureMonths: tenure,
    commencementDate: new Date().toISOString().slice(0, 10),
    emisPaid: 0,
    currentEmi: Math.round(calculateEMI(amt, rate, tenure)),
    outstandingPrincipal: amt,
    remainingTenureMonths: tenure,
    interestMethod: 'reducing',
    rateType: 'floating',
    isSecured: true,
    foreclosureFeePercent: 0,
    partPrepaymentAllowed: true,
    emiProvenance: 'calculated',
    outstandingProvenance: 'calculated',
    tenureProvenance: 'calculated',
  };
}

function ProvenanceTag({ type }: { type: DataProvenance }) {
  const label =
    type === 'lender' ? 'Lender' : type === 'manual' ? 'Manual' : 'Calc';
  const variant =
    type === 'lender' ? 'primary' : type === 'manual' ? 'warning' : 'neutral';
  return <Badge variant={variant}>{label}</Badge>;
}

export function MyLoansModule() {
  const {
    loans,
    addLoan,
    updateLoan,
    duplicateLoan,
    archiveLoan,
    removeLoan,
  } = useLoanStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<LoanProfile | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [subTab, setSubTab] = useState<'portfolio' | 'schedule'>('portfolio');
  const [showArchived, setShowArchived] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<{
    matched: string[];
    warnings: string[];
    fileName: string;
  } | null>(null);

  const visibleLoans = loans.filter((l) => (showArchived ? true : !l.isArchived));

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfLoading(true);
    setPdfNotice(null);
    try {
      const text = await extractTextFromPdfFile(file);
      const parsed = parseLoanStatementText(text);
      const loan = parsedPdfToLoanProfile(parsed);
      setEditingId(loan.id);
      setDraft(loan);
      setPdfNotice({
        matched: parsed.matchedFields,
        warnings: parsed.warnings,
        fileName: file.name,
      });
    } catch {
      setPdfNotice({
        matched: [],
        warnings: [
          'Could not read this PDF file. Please ensure it is a valid, unencrypted PDF or enter details manually.',
        ],
        fileName: file.name,
      });
    } finally {
      setPdfLoading(false);
      e.target.value = '';
    }
  };

  const startEdit = (loan: LoanProfile) => {
    setEditingId(loan.id);
    setDraft({ ...loan });
  };

  const handleSave = () => {
    if (!draft) return;
    if (loans.some((l) => l.id === draft.id)) {
      updateLoan(draft.id, draft);
    } else {
      addLoan(draft);
    }
    setEditingId(null);
    setDraft(null);
  };

  const handleAddNew = () => {
    setShowOnboarding(true);
    setDraft(null);
  };

  if (subTab === 'schedule') {
    return (
      <div className="space-y-4">
        <div className="inline-flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-1 text-xs">
          <button
            onClick={() => setSubTab('portfolio')}
            className="px-3.5 py-1.5 rounded-lg font-medium text-[var(--text-secondary)] cursor-pointer"
          >
            Loan Portfolio
          </button>
          <button
            onClick={() => setSubTab('schedule')}
            className="px-3.5 py-1.5 rounded-lg font-medium bg-[var(--bg-surface)] shadow-xs cursor-pointer"
          >
            Repayment Schedule
          </button>
        </div>
        <AmortisationModule />
      </div>
    );
  }

  const recalcDraftFromTerms = (next: LoanProfile) => {
    const emi = Math.round(
      calculateEMI(
        next.originalAmount,
        next.currentRate,
        next.originalTenureMonths,
        next.interestMethod
      )
    );
    const out = Number(
      calculateOutstandingBalance(
        next.originalAmount,
        next.currentRate,
        next.originalTenureMonths,
        next.emisPaid,
        next.interestMethod
      ).toFixed(2)
    );
    setDraft({
      ...next,
      currentEmi: emi,
      outstandingPrincipal: out,
      remainingTenureMonths: Math.max(1, next.originalTenureMonths - next.emisPaid),
      emiProvenance: 'calculated',
      outstandingProvenance: 'calculated',
      tenureProvenance: 'calculated',
    });
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-1 text-xs">
        <button
          onClick={() => setSubTab('portfolio')}
          className="px-3.5 py-1.5 rounded-lg font-medium bg-[var(--bg-surface)] shadow-xs cursor-pointer"
        >
          Loan Portfolio
        </button>
        <button
          onClick={() => setSubTab('schedule')}
          className="px-3.5 py-1.5 rounded-lg font-medium text-[var(--text-secondary)] cursor-pointer"
        >
          Repayment Schedule
        </button>
      </div>

      <PageHeader
        title="My Loans"
        description="Manage existing debt facilities with manual lender-statement overrides and automatic reconciliation checks."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border border-[#175873]/40 bg-[#175873]/10 text-[#175873] dark:text-[#7DD3FC] hover:bg-[#175873]/15 cursor-pointer transition-colors">
              <FileUp className="w-3.5 h-3.5" />
              <span>{pdfLoading ? 'Reading PDF…' : 'Upload Loan PDF'}</span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                disabled={pdfLoading}
                onChange={handlePdfUpload}
              />
            </label>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowArchived(!showArchived)}
            >
              {showArchived ? 'Hide Archived' : 'Show Archived'}
            </Button>
            <Button size="sm" onClick={handleAddNew}>
              <Plus className="w-4 h-4" />
              Add Loan
            </Button>
          </div>
        }
      />

      {/* Local PDF Import Callout */}
      <Card className="p-4 border-dashed border-[#175873]/40 bg-[#175873]/[0.03]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <Sparkles className="w-4 h-4 text-[#175873] dark:text-[#3DA59C] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                Import directly from your Bank / HFC Statement PDF
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Automatically extracts lender, sanctioned amount, outstanding principal,
                interest rate, EMI, and remaining tenure. Processed 100% locally in your
                browser — your PDF never leaves your device.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-xs font-medium rounded-xl bg-[#175873] text-white hover:bg-[#12455B] cursor-pointer shrink-0">
            <FileUp className="w-4 h-4" />
            <span>{pdfLoading ? 'Extracting…' : 'Choose PDF File'}</span>
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              disabled={pdfLoading}
              onChange={handlePdfUpload}
            />
          </label>
        </div>

        {pdfNotice && (
          <div className="mt-3 pt-3 border-t border-[var(--border-color)] text-xs space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium">Extracted from {pdfNotice.fileName}:</span>
              {pdfNotice.matched.length > 0 ? (
                pdfNotice.matched.map((m) => (
                  <Badge key={m} variant="positive">
                    {m}
                  </Badge>
                ))
              ) : (
                <Badge variant="warning">No fields auto-detected</Badge>
              )}
            </div>
            {pdfNotice.warnings.map((w, idx) => (
              <div key={idx} className="text-[11px] text-[#D97706]">
                {w}
              </div>
            ))}
          </div>
        )}
      </Card>

      {showOnboarding && (
        <OnboardingWizard
          onComplete={(loan) => {
            addLoan(loan);
            setShowOnboarding(false);
          }}
          onCancel={() => setShowOnboarding(false)}
        />
      )}

      {draft && (
        <Card className="border-[#175873]">
          <CardHeader
            title={
              loans.some((l) => l.id === draft.id)
                ? `Edit: ${draft.name}`
                : 'Add New Loan'
            }
            subtitle="Override EMI, balance, or remaining tenure directly from your lender statement, or auto-calculate from original terms."
            action={
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => recalcDraftFromTerms(draft)}
                >
                  Auto-Calc EMI & Balance
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
            }
          />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <InputField
                label="Loan Name"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
              <SelectField
                label="Category"
                value={draft.category}
                onChange={(e) =>
                  setDraft({ ...draft, category: e.target.value as LoanCategory })
                }
              >
                <option value="home">Home Loan</option>
                <option value="personal">Personal Loan</option>
                <option value="car">Car Loan</option>
                <option value="education">Education Loan</option>
                <option value="business">Business Loan</option>
                <option value="lap">Loan Against Property</option>
                <option value="gold">Gold Loan</option>
                <option value="topup">Home Loan Top-Up</option>
                <option value="credit_card">Credit Card Debt</option>
                <option value="other">Other</option>
              </SelectField>
              <InputField
                label="Lender Name"
                value={draft.lender}
                onChange={(e) => setDraft({ ...draft, lender: e.target.value })}
              />
              <SelectField
                label="Security & Rate Type"
                value={`${draft.isSecured ? 'secured' : 'unsecured'}_${draft.rateType}`}
                onChange={(e) => {
                  const [sec, rt] = e.target.value.split('_');
                  setDraft({
                    ...draft,
                    isSecured: sec === 'secured',
                    rateType: rt as 'floating' | 'fixed',
                  });
                }}
              >
                <option value="secured_floating">Secured · Floating</option>
                <option value="secured_fixed">Secured · Fixed</option>
                <option value="unsecured_floating">Unsecured · Floating</option>
                <option value="unsecured_fixed">Unsecured · Fixed</option>
              </SelectField>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <InputField
                label="Original Sanctioned (₹)"
                type="number"
                value={draft.originalAmount}
                onChange={(e) =>
                  setDraft({ ...draft, originalAmount: Number(e.target.value) || 0 })
                }
              />
              <InputField
                label="Current Rate (%)"
                type="number"
                step={0.05}
                value={draft.currentRate}
                onChange={(e) =>
                  setDraft({ ...draft, currentRate: Number(e.target.value) || 0 })
                }
              />
              <InputField
                label="Original Tenure (Mos)"
                type="number"
                value={draft.originalTenureMonths}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    originalTenureMonths: Number(e.target.value) || 1,
                  })
                }
              />
              <InputField
                label="EMIs Paid"
                type="number"
                value={draft.emisPaid}
                onChange={(e) =>
                  setDraft({ ...draft, emisPaid: Number(e.target.value) || 0 })
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--border-color)]">
              <InputField
                label="Outstanding Principal (₹ Override)"
                type="number"
                value={draft.outstandingPrincipal}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    outstandingPrincipal: Number(e.target.value) || 0,
                    outstandingProvenance: 'manual',
                  })
                }
              />
              <InputField
                label="Current EMI (₹ Override)"
                type="number"
                value={draft.currentEmi}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    currentEmi: Number(e.target.value) || 0,
                    emiProvenance: 'manual',
                  })
                }
              />
              <InputField
                label="Remaining Tenure (Mos Override)"
                type="number"
                value={draft.remainingTenureMonths}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    remainingTenureMonths: Number(e.target.value) || 1,
                    tenureProvenance: 'manual',
                  })
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <InputField
                label="Foreclosure Fee (%)"
                type="number"
                step={0.1}
                value={draft.foreclosureFeePercent}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    foreclosureFeePercent: Number(e.target.value) || 0,
                  })
                }
              />
              <InputField
                label="Benchmark (e.g. Repo / PLR)"
                value={draft.benchmark || ''}
                onChange={(e) =>
                  setDraft({ ...draft, benchmark: e.target.value })
                }
              />
              <InputField
                label="Lender Projected Interest (₹)"
                type="number"
                value={draft.lenderProjectedInterest ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    lenderProjectedInterest: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  })
                }
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setDraft(null)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSave}>
                <Check className="w-4 h-4" />
                Save Loan
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Loan Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {visibleLoans.map((l) => {
          const theoreticalEmi = calculateEMI(
            l.outstandingPrincipal,
            l.currentRate,
            l.remainingTenureMonths,
            l.interestMethod
          );
          const diff = Math.abs(theoreticalEmi - l.currentEmi);
          const hasDiscrepancy =
            l.outstandingPrincipal > 0 &&
            l.remainingTenureMonths > 0 &&
            diff > Math.max(250, theoreticalEmi * 0.025);

          return (
            <Card
              key={l.id}
              className={l.isArchived ? 'opacity-60' : undefined}
            >
              <CardHeader
                title={l.name}
                subtitle={`${l.lender} · ${l.category.toUpperCase()} · ${l.rateType}`}
                action={
                  <div className="flex items-center gap-1">
                    {l.isSecured ? (
                      <Badge variant="accent">
                        <Shield className="w-3 h-3" /> Secured
                      </Badge>
                    ) : (
                      <Badge variant="warning">
                        <ShieldOff className="w-3 h-3" /> Unsecured
                      </Badge>
                    )}
                    {l.isDemo && <Badge variant="neutral">Demo</Badge>}
                  </div>
                }
              />
              <CardBody className="space-y-3">
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-[var(--text-secondary)] flex items-center gap-1">
                      Outstanding <ProvenanceTag type={l.outstandingProvenance} />
                    </div>
                    <div className="text-sm font-semibold tabular-nums mt-0.5">
                      {formatINR(l.outstandingPrincipal)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-secondary)] flex items-center gap-1">
                      Monthly EMI <ProvenanceTag type={l.emiProvenance} />
                    </div>
                    <div className="text-sm font-semibold tabular-nums mt-0.5">
                      {formatINR(l.currentEmi)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-secondary)] flex items-center gap-1">
                      Rate & Tenure <ProvenanceTag type={l.tenureProvenance} />
                    </div>
                    <div className="text-sm font-semibold tabular-nums mt-0.5">
                      {formatPercent(l.currentRate)} · {formatTenure(l.remainingTenureMonths)}
                    </div>
                  </div>
                </div>

                {hasDiscrepancy && (
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <strong>Reconciliation Discrepancy:</strong> Based on{' '}
                      {formatINRCompact(l.outstandingPrincipal)} at{' '}
                      {formatPercent(l.currentRate)} for {l.remainingTenureMonths} mos,
                      theoretical EMI is {formatINR(theoreticalEmi)} vs stated{' '}
                      {formatINR(l.currentEmi)} (often due to broken-period interest or
                      lender rounding). Lender data preserved.
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)] text-[11px] text-[var(--text-secondary)]">
                  <span>
                    Sanctioned: {formatINRCompact(l.originalAmount)} · Foreclosure:{' '}
                    {l.foreclosureFeePercent}%
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => startEdit(l)}
                      title="Edit loan"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => duplicateLoan(l.id)}
                      title="Duplicate loan"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => archiveLoan(l.id)}
                      title={l.isArchived ? 'Unarchive' : 'Archive'}
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLoan(l.id)}
                      title="Delete loan"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
