'use client';

import React, { useMemo, useState } from 'react';
import {
  Download,
  Printer,
  Copy,
  Upload,
  Trash2,
  ShieldCheck,
  Check,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useLoanStore } from '@/store/useLoanStore';
import {
  calculateFeesBreakdown,
  calculateLTV,
  formatINR,
  formatINRCompact,
  formatMonthYear,
  simulateRefinancing,
} from '@/lib/finance';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  PageHeader,
} from '@/components/ui/primitives';

export function ReportsModule() {
  const store = useLoanStore();
  const [copied, setCopied] = useState(false);

  const activeLoans = useMemo(
    () => store.loans.filter((l) => !l.isArchived),
    [store.loans]
  );

  const refi = useMemo(
    () =>
      simulateRefinancing({
        loans: activeLoans,
        selectedLoanIds:
          store.selectedLoanIds.length > 0
            ? store.selectedLoanIds
            : activeLoans.map((l) => l.id),
        offers: store.offers,
        charges: store.charges,
        strategy: store.strategy,
        discountRate: store.discountRate,
        feeMode: store.feeMode,
      }),
    [activeLoans, store]
  );

  const fees = useMemo(
    () => calculateFeesBreakdown(store.charges, activeLoans, store.feeMode),
    [store.charges, activeLoans, store.feeMode]
  );

  const ltv = useMemo(
    () => calculateLTV(store.propertyLtv),
    [store.propertyLtv]
  );

  const buildTextSummary = () => {
    return [
      'LOAN INTELLIGENCE — EXECUTIVE FINANCIAL SUMMARY',
      `Generated: ${new Date().toLocaleDateString('en-IN')}`,
      `Active Loans: ${activeLoans.length}`,
      `Total Outstanding Principal: ${formatINR(refi.existingTotalPrincipal)}`,
      `Current Combined EMI: ${formatINR(refi.existingTotalEmi)}`,
      `Proposed Refinanced EMI: ${formatINR(refi.proposedTotalEmi)}`,
      `Total Refinancing Charges: ${formatINR(refi.totalRefinancingExpenses)}`,
      `Gross Interest Savings: ${formatINR(refi.grossInterestSavings)}`,
      `Net Lifetime Savings: ${formatINR(refi.netLifetimeSavings)}`,
      `NPV of Savings (${store.discountRate}%): ${formatINR(refi.npvSavings)}`,
      `Proposed LTV: ${ltv.proposedLtvPercent.toFixed(1)}% (Cap: ${store.propertyLtv.maxLtvPercent}%)`,
      `Debt-Free Date: ${formatMonthYear(refi.existingDebtFreeDate)} -> ${formatMonthYear(refi.proposedDebtFreeDate)}`,
    ].join('\n');
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(buildTextSummary());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Loan Intelligence — Executive Financial Report', 14, 18);
    doc.setFontSize(9);
    doc.text(
      `Generated on ${new Date().toLocaleDateString('en-IN')} | Local-Only Financial Analysis`,
      14,
      25
    );

    autoTable(doc, {
      startY: 32,
      head: [['Metric', 'Existing', 'Proposed Refinance']],
      body: [
        [
          'Principal',
          formatINR(refi.existingTotalPrincipal),
          formatINR(refi.proposedPrincipalWithFinancedFees),
        ],
        ['Monthly EMI', formatINR(refi.existingTotalEmi), formatINR(refi.proposedTotalEmi)],
        [
          'Future Interest',
          formatINR(refi.existingFutureInterest),
          formatINR(refi.proposedFutureInterest),
        ],
        ['Refinancing Charges', '₹0', formatINR(refi.totalRefinancingExpenses)],
        ['Net Lifetime Savings', '—', formatINR(refi.netLifetimeSavings)],
        ['NPV Savings', '—', formatINR(refi.npvSavings)],
      ],
    });

    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10,
      head: [['Loan Name', 'Lender', 'Outstanding', 'Rate %', 'EMI']],
      body: activeLoans.map((l) => [
        l.name,
        l.lender,
        formatINR(l.outstandingPrincipal),
        `${l.currentRate}%`,
        formatINR(l.currentEmi),
      ]),
    });

    doc.save('loan-intelligence-report.pdf');
  };

  const handleDownloadExcel = () => {
    const wb = XLSX.utils.book_new();
    const summarySheet = XLSX.utils.json_to_sheet([
      { Metric: 'Existing Principal', Value: refi.existingTotalPrincipal },
      { Metric: 'Existing Monthly EMI', Value: refi.existingTotalEmi },
      { Metric: 'Proposed Monthly EMI', Value: refi.proposedTotalEmi },
      { Metric: 'Total Refinancing Charges', Value: refi.totalRefinancingExpenses },
      { Metric: 'Gross Interest Savings', Value: refi.grossInterestSavings },
      { Metric: 'Net Lifetime Savings', Value: refi.netLifetimeSavings },
      { Metric: 'NPV Savings', Value: refi.npvSavings },
    ]);
    const loansSheet = XLSX.utils.json_to_sheet(
      activeLoans.map((l) => ({
        Name: l.name,
        Lender: l.lender,
        Category: l.category,
        Outstanding: l.outstandingPrincipal,
        Rate: l.currentRate,
        EMI: l.currentEmi,
        RemainingMonths: l.remainingTenureMonths,
      }))
    );
    const chargesSheet = XLSX.utils.json_to_sheet(
      fees.items.map((i) => ({
        Charge: i.charge.name,
        BaseAmount: i.baseAmount,
        GST: i.gstAmount,
        Total: i.totalAmount,
        Mode: i.charge.paidMode,
      }))
    );
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Executive Summary');
    XLSX.utils.book_append_sheet(wb, loansSheet, 'Existing Loans');
    XLSX.utils.book_append_sheet(wb, chargesSheet, 'Charges');
    XLSX.writeFile(wb, 'loan-intelligence-workbook.xlsx');
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        loans: store.loans,
        selectedLoanIds: store.selectedLoanIds,
        offers: store.offers,
        charges: store.charges,
        propertyLtv: store.propertyLtv,
        affordability: store.affordability,
        scenarios: store.scenarios,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'loan-intelligence-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Exports"
        description="Generate executive PDF reports, Excel workbooks, JSON scenario backups, or copy a concise financial brief."
        actions={
          <>
            <Button size="sm" onClick={handleDownloadPdf}>
              <Download className="w-3.5 h-3.5" /> Download PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDownloadExcel}>
              <Download className="w-3.5 h-3.5" /> Download Excel
            </Button>
            <Button variant="outline" size="sm" onClick={handleCopy}>
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Summary'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader title="Executive Summary Preview" />
          <CardBody className="space-y-2 text-xs tabular-nums">
            {[
              ['Total Outstanding Principal', formatINR(refi.existingTotalPrincipal)],
              ['Existing Combined Monthly EMI', formatINR(refi.existingTotalEmi)],
              ['Proposed Monthly EMI', formatINR(refi.proposedTotalEmi)],
              ['Total Refinancing Charges', formatINR(refi.totalRefinancingExpenses)],
              ['Gross Interest Savings', formatINRCompact(refi.grossInterestSavings)],
              ['Net Lifetime Savings', formatINRCompact(refi.netLifetimeSavings)],
              ['NPV of Refinancing Savings', formatINRCompact(refi.npvSavings)],
              ['Proposed Property LTV', `${ltv.proposedLtvPercent.toFixed(1)}%`],
            ].map(([k, v]) => (
              <div
                key={k}
                className="flex justify-between py-1.5 border-b border-[var(--border-color)] last:border-0"
              >
                <span className="text-[var(--text-secondary)]">{k}</span>
                <span className="font-semibold">{v}</span>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Scenario Data Portability (JSON)"
            subtitle="Export or import your local loan profile without cloud storage"
          />
          <CardBody className="space-y-3 text-xs">
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Download your complete portfolio, offers, charges, and saved scenarios as
              a portable JSON file stored only on your device.
            </p>
            <Button variant="outline" size="sm" onClick={handleExportJson}>
              <Download className="w-3.5 h-3.5" /> Export JSON Profile
            </Button>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

export function SettingsModule() {
  const {
    theme,
    setTheme,
    isDemoMode,
    loadDemoProfile,
    clearAllData,
    importJsonState,
  } = useLoanStore();
  const [importStatus, setImportStatus] = useState<string>('');

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importJsonState(String(reader.result || ''));
      setImportStatus(
        ok ? 'Profile imported successfully.' : 'Invalid JSON backup file.'
      );
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & Data Privacy"
        description="Control appearance, local-only data storage, demonstration mode, and profile reset."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader
            title="Privacy & Local-Only Storage"
            action={<Badge variant="positive"><ShieldCheck className="w-3 h-3" /> Local Only</Badge>}
          />
          <CardBody className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              All loan profiles, lender offers, charges, and scenarios are stored
              exclusively in your browser&apos;s <code className="font-mono">localStorage</code>.
            </p>
            <ul className="list-disc pl-4 space-y-1">
              <li>No account registration required.</li>
              <li>No financial data is transmitted to external servers or analytics.</li>
              <li>No loan amounts or rates are exposed in URLs.</li>
            </ul>

            <div className="pt-3 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={loadDemoProfile}>
                {isDemoMode ? 'Reset Demo Profile' : 'Load Demo Profile'}
              </Button>
              <Button variant="danger" size="sm" onClick={clearAllData}>
                <Trash2 className="w-3.5 h-3.5" /> Delete All Local Data
              </Button>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Appearance & Backup Import" />
          <CardBody className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <span>Color Theme</span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={theme === 'light' ? 'primary' : 'outline'}
                  onClick={() => setTheme('light')}
                >
                  Light
                </Button>
                <Button
                  size="sm"
                  variant={theme === 'dark' ? 'primary' : 'outline'}
                  onClick={() => setTheme('dark')}
                >
                  Dark
                </Button>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-color)] space-y-2">
              <div className="font-medium">Import JSON Profile</div>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--border-color)] cursor-pointer hover:bg-[var(--bg-subtle)]">
                <Upload className="w-3.5 h-3.5" />
                <span>Select JSON Backup File</span>
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleFileImport}
                />
              </label>
              {importStatus && (
                <div className="text-[11px] text-[#16A34A]">{importStatus}</div>
              )}
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
