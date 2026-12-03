'use client';

import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useLoanStore } from '@/store/useLoanStore';
import {
  formatINR,
  generateAmortisationSchedule,
  summarizeYearlySchedule,
} from '@/lib/finance';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  InputField,
  PageHeader,
  SelectField,
} from '@/components/ui/primitives';

export function AmortisationModule() {
  const { loans } = useLoanStore();
  const activeLoans = useMemo(() => loans.filter((l) => !l.isArchived), [loans]);

  const [loanId, setLoanId] = useState<string>(activeLoans[0]?.id || '');
  const [viewMode, setViewMode] = useState<'monthly' | 'yearly'>('monthly');
  const [fyFilter, setFyFilter] = useState<string>('all');
  const [searchDate, setSearchDate] = useState<string>('');
  const [page, setPage] = useState(1);
  const pageSize = 24;

  const targetLoan = activeLoans.find((l) => l.id === loanId) || activeLoans[0];

  const schedule = useMemo(() => {
    if (!targetLoan) return [];
    return generateAmortisationSchedule({
      principal: targetLoan.outstandingPrincipal,
      annualRate: targetLoan.currentRate,
      tenureMonths: targetLoan.remainingTenureMonths,
      fixedEmi: targetLoan.currentEmi > 0 ? targetLoan.currentEmi : undefined,
      method: targetLoan.interestMethod,
    });
  }, [targetLoan]);

  const yearly = useMemo(() => summarizeYearlySchedule(schedule), [schedule]);
  const financialYears = useMemo(
    () => yearly.map((y) => y.financialYear),
    [yearly]
  );

  const filteredMonthly = useMemo(() => {
    return schedule.filter((r) => {
      if (fyFilter !== 'all' && r.financialYear !== fyFilter) return false;
      if (searchDate && !r.date.includes(searchDate)) return false;
      return true;
    });
  }, [schedule, fyFilter, searchDate]);

  const totalPages = Math.max(1, Math.ceil(filteredMonthly.length / pageSize));
  const pagedMonthly = filteredMonthly.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const exportCsv = () => {
    const header = [
      'Installment',
      'Date',
      'FY',
      'Opening Balance',
      'Rate %',
      'EMI',
      'Principal',
      'Interest',
      'Prepayment',
      'Charges',
      'Closing Balance',
    ].join(',');
    const lines = filteredMonthly.map((r) =>
      [
        r.installmentNumber,
        r.date,
        r.financialYear,
        r.openingBalance.toFixed(2),
        r.annualRate.toFixed(2),
        r.scheduledEmi.toFixed(2),
        r.principalComponent.toFixed(2),
        r.interestComponent.toFixed(2),
        r.additionalPrepayment.toFixed(2),
        r.applicableCharges.toFixed(2),
        r.closingBalance.toFixed(2),
      ].join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${targetLoan?.name || 'amortisation'}-schedule.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(
      filteredMonthly.map((r) => ({
        Installment: r.installmentNumber,
        Date: r.date,
        FY: r.financialYear,
        Opening: Number(r.openingBalance.toFixed(2)),
        Rate: r.annualRate,
        EMI: Number(r.scheduledEmi.toFixed(2)),
        Principal: Number(r.principalComponent.toFixed(2)),
        Interest: Number(r.interestComponent.toFixed(2)),
        Closing: Number(r.closingBalance.toFixed(2)),
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Amortisation');
    XLSX.writeFile(wb, `${targetLoan?.name || 'amortisation'}-schedule.xlsx`);
  };

  const exportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(14);
    doc.text(
      `Loan Intelligence — Amortisation Schedule (${targetLoan?.name || ''})`,
      14,
      15
    );
    autoTable(doc, {
      startY: 22,
      head: [
        [
          '#',
          'Date',
          'FY',
          'Opening',
          'Rate',
          'EMI',
          'Principal',
          'Interest',
          'Closing',
        ],
      ],
      body: filteredMonthly.slice(0, 120).map((r) => [
        r.installmentNumber,
        r.date,
        r.financialYear,
        formatINR(r.openingBalance),
        `${r.annualRate.toFixed(2)}%`,
        formatINR(r.scheduledEmi),
        formatINR(r.principalComponent),
        formatINR(r.interestComponent),
        formatINR(r.closingBalance),
      ]),
      styles: { fontSize: 8 },
    });
    doc.save(`${targetLoan?.name || 'amortisation'}-schedule.pdf`);
  };

  if (!targetLoan) {
    return (
      <PageHeader
        title="Amortisation Schedule"
        description="Add a loan in My Loans to view its monthly and yearly schedule."
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Amortisation Schedule"
        description="Complete monthly and Indian FY repayment schedule with final-EMI rounding adjustment and CSV/Excel/PDF exports."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={exportExcel}>
              <Download className="w-3.5 h-3.5" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={exportPdf}>
              <Download className="w-3.5 h-3.5" /> PDF
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print
            </Button>
          </>
        }
      />

      <Card>
        <CardBody className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <SelectField
            label="Select Loan"
            value={targetLoan.id}
            onChange={(e) => {
              setLoanId(e.target.value);
              setPage(1);
            }}
          >
            {activeLoans.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.lender})
              </option>
            ))}
          </SelectField>

          <SelectField
            label="View Granularity"
            value={viewMode}
            onChange={(e) =>
              setViewMode(e.target.value as 'monthly' | 'yearly')
            }
          >
            <option value="monthly">Monthly Instalments</option>
            <option value="yearly">Yearly Summary (FY)</option>
          </SelectField>

          <SelectField
            label="Filter Financial Year"
            value={fyFilter}
            onChange={(e) => {
              setFyFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Financial Years</option>
            {financialYears.map((fy) => (
              <option key={fy} value={fy}>
                {fy}
              </option>
            ))}
          </SelectField>

          <InputField
            label="Search Month (YYYY-MM)"
            placeholder="e.g. 2027-04"
            value={searchDate}
            onChange={(e) => {
              setSearchDate(e.target.value);
              setPage(1);
            }}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title={
            viewMode === 'monthly'
              ? `Monthly Schedule (${filteredMonthly.length} instalments)`
              : `Yearly Summary (${yearly.length} financial years)`
          }
        />
        <div className="overflow-x-auto">
          {viewMode === 'monthly' ? (
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">FY</th>
                  <th className="px-3 py-2.5 text-right">Opening</th>
                  <th className="px-3 py-2.5 text-right">Rate</th>
                  <th className="px-3 py-2.5 text-right">EMI</th>
                  <th className="px-3 py-2.5 text-right">Principal</th>
                  <th className="px-3 py-2.5 text-right">Interest</th>
                  <th className="px-3 py-2.5 text-right">Closing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)] tabular-nums">
                {pagedMonthly.map((r) => (
                  <tr key={r.installmentNumber} className="hover:bg-[var(--bg-subtle)]/40">
                    <td className="px-3 py-2">{r.installmentNumber}</td>
                    <td className="px-3 py-2">{r.date}</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">
                      {r.financialYear}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {formatINR(r.openingBalance)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {r.annualRate.toFixed(2)}%
                    </td>
                    <td className="px-3 py-2 text-right font-medium">
                      {formatINR(r.scheduledEmi)}
                    </td>
                    <td className="px-3 py-2 text-right text-[#16A34A]">
                      {formatINR(r.principalComponent)}
                    </td>
                    <td className="px-3 py-2 text-right text-[#D97706]">
                      {formatINR(r.interestComponent)}
                    </td>
                    <td className="px-3 py-2 text-right font-medium">
                      {formatINR(r.closingBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-2.5">Financial Year</th>
                  <th className="px-4 py-2.5 text-right">Opening Balance</th>
                  <th className="px-4 py-2.5 text-right">Total EMI</th>
                  <th className="px-4 py-2.5 text-right">Principal</th>
                  <th className="px-4 py-2.5 text-right">Interest</th>
                  <th className="px-4 py-2.5 text-right">Closing Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)] tabular-nums">
                {yearly.map((y) => (
                  <tr key={y.financialYear}>
                    <td className="px-4 py-2.5 font-medium">{y.financialYear}</td>
                    <td className="px-4 py-2.5 text-right">
                      {formatINR(y.openingBalance)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatINR(y.totalEmi)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-[#16A34A]">
                      {formatINR(y.totalPrincipal)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-[#D97706]">
                      {formatINR(y.totalInterest)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold">
                      {formatINR(y.closingBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {viewMode === 'monthly' && totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[var(--border-color)] flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)]">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
