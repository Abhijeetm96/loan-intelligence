'use client';

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from 'recharts';
import { AlertTriangle, CheckSquare, Square } from 'lucide-react';
import { useLoanStore } from '@/store/useLoanStore';
import {
  formatINR,
  formatINRCompact,
  formatTenure,
  simulateRefinancing,
} from '@/lib/finance';
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  InputField,
  KpiCard,
  PageHeader,
} from '@/components/ui/primitives';

export function ConsolidationModule() {
  const { loans, charges, discountRate } = useLoanStore();
  const activeLoans = useMemo(() => loans.filter((l) => !l.isArchived), [loans]);

  const [includedIds, setIncludedIds] = useState<string[]>(() =>
    activeLoans.map((l) => l.id)
  );
  const [consolidatedRate, setConsolidatedRate] = useState(8.0);
  const [consolidatedTenure, setConsolidatedTenure] = useState(180);
  const [securedConversion, setSecuredConversion] = useState(true);

  const toggleId = (id: string) => {
    setIncludedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedLoans = useMemo(
    () => activeLoans.filter((l) => includedIds.includes(l.id)),
    [activeLoans, includedIds]
  );

  const consolidatedResult = useMemo(
    () =>
      simulateRefinancing({
        loans: activeLoans,
        selectedLoanIds: includedIds,
        offers: {},
        charges,
        strategy: 'consolidate_all',
        discountRate,
        consolidatedOffer: {
          loanId: 'consolidated',
          newLender: 'Consolidated Facility',
          proposedRate: consolidatedRate,
          proposedTenureMonths: consolidatedTenure,
          rateType: 'floating',
        },
      }),
    [activeLoans, includedIds, charges, discountRate, consolidatedRate, consolidatedTenure]
  );

  const unsecuredConverted = useMemo(
    () =>
      securedConversion
        ? selectedLoans
            .filter((l) => !l.isSecured)
            .reduce((s, l) => s + l.outstandingPrincipal, 0)
        : 0,
    [selectedLoans, securedConversion]
  );

  const securedBefore = selectedLoans
    .filter((l) => l.isSecured)
    .reduce((s, l) => s + l.outstandingPrincipal, 0);
  const unsecuredBefore = selectedLoans
    .filter((l) => !l.isSecured)
    .reduce((s, l) => s + l.outstandingPrincipal, 0);

  const securedAfter = securedConversion
    ? consolidatedResult.proposedPrincipalWithFinancedFees
    : securedBefore;
  const unsecuredAfter = securedConversion
    ? 0
    : unsecuredBefore;

  const isLowerEmiHigherCost =
    consolidatedResult.monthlyEmiSavings > 0 &&
    consolidatedResult.netLifetimeSavings < 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Debt Consolidation Simulator"
        description="Evaluate combining home loans, personal loans, and credit card debt into a single facility — including collateral conversion risk."
      />

      {unsecuredConverted > 0 && (
        <Card className="p-4 border-amber-400 bg-amber-50/60 dark:bg-amber-950/30 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-semibold text-amber-900 dark:text-amber-300">
              Unsecured Debt Converted to Property-Backed Collateral
            </div>
            <p className="text-[var(--text-secondary)] mt-0.5">
              You are converting {formatINRCompact(unsecuredConverted)} of unsecured debt
              into property-backed secured borrowing. Defaulting on the consolidated loan
              puts your underlying property collateral at risk.
            </p>
          </div>
        </Card>
      )}

      {isLowerEmiHigherCost && (
        <Card className="p-4 border-[#DC2626] bg-red-50/50 dark:bg-red-950/30 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-semibold text-[#DC2626]">
              Lower EMI Trap Warning
            </div>
            <p className="text-[var(--text-secondary)] mt-0.5">
              Although your monthly EMI drops by{' '}
              {formatINR(consolidatedResult.monthlyEmiSavings)}, extending the tenure
              increases total borrowing cost by{' '}
              {formatINRCompact(Math.abs(consolidatedResult.netLifetimeSavings))}.
            </p>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5">
          <CardHeader title="Consolidation Terms & Liabilities" />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Consolidated Rate (%)"
                type="number"
                step={0.05}
                value={consolidatedRate}
                onChange={(e) =>
                  setConsolidatedRate(Number(e.target.value) || 0)
                }
              />
              <InputField
                label="Consolidated Tenure (Mos)"
                type="number"
                min={6}
                max={360}
                value={consolidatedTenure}
                onChange={(e) =>
                  setConsolidatedTenure(Number(e.target.value) || 12)
                }
                hint={formatTenure(consolidatedTenure)}
              />
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={securedConversion}
                onChange={(e) => setSecuredConversion(e.target.checked)}
              />
              <span>Consolidated facility is property-backed (secured)</span>
            </label>

            <div className="pt-2 border-t border-[var(--border-color)] space-y-2">
              <div className="text-xs font-semibold">Select Liabilities</div>
              {activeLoans.map((l) => {
                const checked = includedIds.includes(l.id);
                return (
                  <button
                    key={l.id}
                    onClick={() => toggleId(l.id)}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl border border-[var(--border-color)] text-xs hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-[#175873]" />
                      ) : (
                        <Square className="w-4 h-4 text-[var(--text-secondary)]" />
                      )}
                      <div className="text-left">
                        <div className="font-medium">{l.name}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {l.currentRate}% · {l.isSecured ? 'Secured' : 'Unsecured'}
                        </div>
                      </div>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatINRCompact(l.outstandingPrincipal)}
                    </span>
                  </button>
                );
              })}
            </div>
          </CardBody>
        </Card>

        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <KpiCard
              label="Consolidated Monthly EMI"
              value={formatINR(consolidatedResult.proposedTotalEmi)}
              subvalue={`vs Existing Combined: ${formatINR(
                consolidatedResult.existingTotalEmi
              )}`}
            />
            <KpiCard
              label="Net Consolidation Savings"
              value={formatINRCompact(consolidatedResult.netLifetimeSavings)}
              subvalue={`Charges: ${formatINRCompact(
                consolidatedResult.totalRefinancingExpenses
              )}`}
              trend={
                consolidatedResult.netLifetimeSavings >= 0
                  ? 'positive'
                  : 'negative'
              }
            />
            <KpiCard
              label="Secured Debt (Before → After)"
              value={`${formatINRCompact(securedBefore)} → ${formatINRCompact(
                securedAfter
              )}`}
              subvalue={`Unsecured: ${formatINRCompact(
                unsecuredBefore
              )} → ${formatINRCompact(unsecuredAfter)}`}
            />
            <KpiCard
              label="Future Interest (Before → After)"
              value={`${formatINRCompact(
                consolidatedResult.existingFutureInterest
              )} → ${formatINRCompact(
                consolidatedResult.proposedFutureInterest
              )}`}
              subvalue={`Tenure: ${formatTenure(
                consolidatedResult.proposedTenureMonths
              )}`}
            />
          </div>

          <Card>
            <CardHeader
              title="Before vs After Consolidation (Visual)"
              subtitle="Interest cost and secured vs unsecured debt shift"
            />
            <CardBody className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    {
                      name: 'Future Interest',
                      before: Math.round(consolidatedResult.existingFutureInterest),
                      after: Math.round(consolidatedResult.proposedFutureInterest),
                    },
                    {
                      name: 'Secured Debt',
                      before: Math.round(securedBefore),
                      after: Math.round(securedAfter),
                    },
                    {
                      name: 'Unsecured Debt',
                      before: Math.round(unsecuredBefore),
                      after: Math.round(unsecuredAfter),
                    },
                  ]}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis
                    tickFormatter={(v) => formatINRCompact(v)}
                    tick={{ fontSize: 11 }}
                    width={64}
                  />
                  <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="before" name="Before" fill="#DC2626" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="after" name="After Consolidation" fill="#175873" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Incremental Loan Consolidation Check"
              subtitle="Green = including this loan saves money. Red = stretching a short loan (like a 6-year Personal Loan) into a longer tenure increases total interest even at a lower rate."
            />
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-2">Loan</th>
                    <th className="px-4 py-2 text-right">Existing Rate</th>
                    <th className="px-4 py-2 text-right">Consolidated Rate</th>
                    <th className="px-4 py-2 text-right">Net Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)] tabular-nums">
                  {consolidatedResult.perLoanComparison.map((p) => (
                    <tr key={p.loanId}>
                      <td className="px-4 py-2.5 font-medium">{p.loanName}</td>
                      <td className="px-4 py-2.5 text-right">{p.existingRate}%</td>
                      <td className="px-4 py-2.5 text-right">{p.proposedRate}%</td>
                      <td className="px-4 py-2.5 text-right">
                        <Badge variant={p.netSavings >= 0 ? 'positive' : 'negative'}>
                          {formatINRCompact(p.netSavings)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
