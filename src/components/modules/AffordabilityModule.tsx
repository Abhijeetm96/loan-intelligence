'use client';

import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  Legend,
} from 'recharts';
import { Info } from 'lucide-react';
import { useLoanStore } from '@/store/useLoanStore';
import {
  calculateAffordability,
  formatINR,
  formatINRCompact,
  formatPercent,
} from '@/lib/finance';
import {
  Card,
  CardBody,
  CardHeader,
  InputField,
  KpiCard,
  PageHeader,
} from '@/components/ui/primitives';

export function AffordabilityModule() {
  const { affordability, updateAffordability } = useLoanStore();

  const res = useMemo(
    () => calculateAffordability(affordability),
    [affordability]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Loan Affordability & Cash-Flow Resilience"
        description="Evaluate EMI-to-income (FOIR), emergency fund coverage, and stress-test income drops or expense inflation."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5">
          <CardHeader title="Household Income & Obligations" />
          <CardBody className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Monthly Take-Home (₹)"
                type="number"
                step={5000}
                value={affordability.monthlyTakeHome}
                onChange={(e) =>
                  updateAffordability({
                    monthlyTakeHome: Number(e.target.value) || 0,
                  })
                }
              />
              <InputField
                label="Other Income (₹)"
                type="number"
                step={5000}
                value={affordability.otherIncome}
                onChange={(e) =>
                  updateAffordability({
                    otherIncome: Number(e.target.value) || 0,
                  })
                }
              />
              <InputField
                label="Essential Expenses (₹)"
                type="number"
                step={2000}
                value={affordability.essentialExpenses}
                onChange={(e) =>
                  updateAffordability({
                    essentialExpenses: Number(e.target.value) || 0,
                  })
                }
              />
              <InputField
                label="Existing EMIs (₹)"
                type="number"
                step={2000}
                value={affordability.existingEmis}
                onChange={(e) =>
                  updateAffordability({
                    existingEmis: Number(e.target.value) || 0,
                  })
                }
              />
              <InputField
                label="Other Obligations (₹)"
                type="number"
                step={1000}
                value={affordability.otherObligations}
                onChange={(e) =>
                  updateAffordability({
                    otherObligations: Number(e.target.value) || 0,
                  })
                }
              />
              <InputField
                label="Monthly Savings Target (₹)"
                type="number"
                step={2000}
                value={affordability.monthlySavingsTarget}
                onChange={(e) =>
                  updateAffordability({
                    monthlySavingsTarget: Number(e.target.value) || 0,
                  })
                }
              />
              <InputField
                label="Emergency Fund (₹)"
                type="number"
                step={25000}
                value={affordability.emergencyFundBalance}
                onChange={(e) =>
                  updateAffordability({
                    emergencyFundBalance: Number(e.target.value) || 0,
                  })
                }
              />
              <InputField
                label="Max FOIR / DSR (%)"
                type="number"
                step={1}
                value={affordability.maxDebtServiceRatioPercent}
                onChange={(e) =>
                  updateAffordability({
                    maxDebtServiceRatioPercent: Number(e.target.value) || 50,
                  })
                }
              />
            </div>

            <div className="pt-2 border-t border-[var(--border-color)] grid grid-cols-2 gap-3">
              <InputField
                label="Income Shock (-%)"
                type="number"
                min={0}
                max={80}
                value={affordability.incomeShockPercent}
                onChange={(e) =>
                  updateAffordability({
                    incomeShockPercent: Number(e.target.value) || 0,
                  })
                }
              />
              <InputField
                label="Expense Inflation (+%)"
                type="number"
                min={0}
                max={100}
                value={affordability.expenseShockPercent}
                onChange={(e) =>
                  updateAffordability({
                    expenseShockPercent: Number(e.target.value) || 0,
                  })
                }
              />
            </div>

            <div className="p-3 rounded-xl bg-[var(--bg-subtle)] text-[11px] text-[var(--text-secondary)] flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Personal affordability reflects household cash-flow comfort and differs
                from bank credit-underwriting eligibility.
              </span>
            </div>
          </CardBody>
        </Card>

        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <KpiCard
              label="FOIR (Fixed Obligations / Income)"
              value={formatPercent(res.foirPercent)}
              subvalue={`EMI-to-Income: ${formatPercent(
                res.emiToIncomePercent
              )} · Cap: ${affordability.maxDebtServiceRatioPercent}%`}
              trend={
                res.foirPercent > affordability.maxDebtServiceRatioPercent
                  ? 'negative'
                  : 'positive'
              }
            />
            <KpiCard
              label="Monthly Surplus (After Savings)"
              value={formatINR(res.monthlySurplus)}
              subvalue={`Disposable Income: ${formatINR(res.disposableIncome)}`}
              trend={res.monthlySurplus >= 0 ? 'positive' : 'negative'}
            />
            <KpiCard
              label="Max Affordable EMI"
              value={formatINR(res.maxAffordableEmi)}
              subvalue={`Est. Loan @ ${affordability.assumedRate}% / ${affordability.assumedTenureMonths}m: ${formatINRCompact(
                res.estimatedAffordableLoan
              )}`}
            />
            <KpiCard
              label="Emergency Fund Coverage"
              value={`${res.emergencyFundMonths.toFixed(1)} months`}
              subvalue={`3m: ${formatINRCompact(
                res.threeMonthRequirement
              )} · 6m: ${formatINRCompact(res.sixMonthRequirement)}`}
              trend={res.emergencyFundMonths >= 6 ? 'positive' : 'warning' as never}
            />
          </div>

          <Card>
            <CardHeader
              title="Monthly Income Allocation"
              subtitle="Where your monthly household income goes"
            />
            <CardBody className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Essential Expenses', value: Math.round(res.stressedExpenses) },
                      { name: 'Existing EMIs', value: Math.round(affordability.existingEmis) },
                      { name: 'Other Obligations', value: Math.round(affordability.otherObligations) },
                      { name: 'Savings Target', value: Math.round(affordability.monthlySavingsTarget) },
                      { name: 'Free Surplus', value: Math.round(Math.max(0, res.monthlySurplus)) },
                    ]}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    <Cell fill="#D97706" />
                    <Cell fill="#DC2626" />
                    <Cell fill="#64748B" />
                    <Cell fill="#175873" />
                    <Cell fill="#16A34A" />
                  </Pie>
                  <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Monthly Cash-Flow Waterfall" />
            <CardBody className="space-y-2.5 text-xs tabular-nums">
              {[
                ['Stressed Monthly Income', formatINR(res.stressedIncome)],
                ['Less: Essential Living Expenses', formatINR(res.stressedExpenses)],
                ['Less: Existing EMIs', formatINR(affordability.existingEmis)],
                ['Less: Other Obligations', formatINR(affordability.otherObligations)],
                ['Less: Monthly Savings Target', formatINR(affordability.monthlySavingsTarget)],
                ['Net Unallocated Monthly Surplus', formatINR(res.monthlySurplus)],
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
        </div>
      </div>
    </div>
  );
}
