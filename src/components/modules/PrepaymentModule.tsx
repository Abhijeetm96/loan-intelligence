'use client';

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from 'recharts';
import { useLoanStore } from '@/store/useLoanStore';
import {
  formatINR,
  formatINRCompact,
  formatMonthYear,
  formatTenure,
  simulatePrepayment,
  summarizeYearlySchedule,
  type DebtStrategy,
} from '@/lib/finance';
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  ChartGranularityToggle,
  InputField,
  KpiCard,
  PageHeader,
  SelectField,
} from '@/components/ui/primitives';

export function PrepaymentModule() {
  const { loans, chartGranularity, setChartGranularity } = useLoanStore();
  const activeLoans = useMemo(() => loans.filter((l) => !l.isArchived), [loans]);

  const [selectedLoanId, setSelectedLoanId] = useState<string>(
    activeLoans[0]?.id || ''
  );
  const [mode, setMode] = useState<'reduce_tenure' | 'reduce_emi'>('reduce_tenure');
  const [lumpSumAmount, setLumpSumAmount] = useState(200_000);
  const [lumpSumMonth, setLumpSumMonth] = useState(3);
  const [monthlyExtra, setMonthlyExtra] = useState(5_000);
  const [quarterlyExtra, setQuarterlyExtra] = useState(0);
  const [annualExtra, setAnnualExtra] = useState(50_000);
  const [annualStepUpPercent, setAnnualStepUpPercent] = useState(5);
  const [penaltyPercent, setPenaltyPercent] = useState(0);
  const [debtStrategy, setDebtStrategy] = useState<DebtStrategy>('avalanche');

  const targetLoan =
    activeLoans.find((l) => l.id === selectedLoanId) || activeLoans[0];

  const result = useMemo(() => {
    if (!targetLoan) return null;
    return simulatePrepayment(targetLoan, {
      mode,
      lumpSumAmount,
      lumpSumMonth,
      monthlyExtra,
      quarterlyExtra,
      annualExtra,
      annualStepUpPercent,
      salaryIncrementPercent: 0,
      irregularPrepayments: [],
      penaltyPercent,
    });
  }, [
    targetLoan,
    mode,
    lumpSumAmount,
    lumpSumMonth,
    monthlyExtra,
    quarterlyExtra,
    annualExtra,
    annualStepUpPercent,
    penaltyPercent,
  ]);

  const orderedLoans = useMemo(() => {
    const copy = [...activeLoans];
    if (debtStrategy === 'avalanche') {
      return copy.sort((a, b) => b.currentRate - a.currentRate);
    }
    if (debtStrategy === 'snowball') {
      return copy.sort((a, b) => a.outstandingPrincipal - b.outstandingPrincipal);
    }
    if (debtStrategy === 'highest_emi') {
      return copy.sort((a, b) => b.currentEmi - a.currentEmi);
    }
    return copy;
  }, [activeLoans, debtStrategy]);

  const chartData = useMemo(() => {
    if (!result) return [];
    if (chartGranularity === 'yearly') {
      const baseY = summarizeYearlySchedule(result.baselineSchedule);
      const revY = summarizeYearlySchedule(result.revisedSchedule);
      const baseMap = new Map(baseY.map((y) => [y.financialYear, y.closingBalance]));
      const revMap = new Map(revY.map((y) => [y.financialYear, y.closingBalance]));
      const allFys = Array.from(
        new Set([
          ...baseY.map((y) => y.financialYear),
          ...revY.map((y) => y.financialYear),
        ])
      );
      return allFys.map((fy) => ({
        label: fy.replace('FY ', ''),
        baseline: Math.round(baseMap.get(fy) ?? 0),
        revised: Math.round(revMap.get(fy) ?? 0),
      }));
    }

    const maxLen = Math.max(
      result.baselineSchedule.length,
      result.revisedSchedule.length
    );
    const pts = [];
    for (let i = 0; i < maxLen; i++) {
      const b = result.baselineSchedule[i];
      const r = result.revisedSchedule[i];
      pts.push({
        label: b?.date || r?.date || `M${i + 1}`,
        baseline: b ? Math.round(b.closingBalance) : 0,
        revised: r ? Math.round(r.closingBalance) : 0,
      });
    }
    return pts;
  }, [result, chartGranularity]);

  if (!targetLoan || !result) {
    return (
      <PageHeader
        title="Prepayment Simulator"
        description="Add a loan in My Loans to simulate prepayments and EMI step-ups."
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Prepayment & Repayment Optimiser"
        description="Simulate lump-sum, recurring, and salary step-up prepayments alongside Avalanche vs Snowball payoff priority."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5">
          <CardHeader
            title="How much extra can you afford to pay?"
            subtitle="Tap a quick option or enter your own amount"
          />
          <CardBody className="space-y-3.5">
            <div className="flex flex-wrap gap-2">
              {[
                { label: '+₹1,000/mo', monthly: 1000, annual: 0 },
                { label: '+₹5,000/mo', monthly: 5000, annual: 0 },
                { label: '+₹10,000/mo', monthly: 10000, annual: 0 },
                {
                  label: '1 Extra EMI / yr',
                  monthly: 0,
                  annual: Math.round(targetLoan.currentEmi),
                },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setMonthlyExtra(preset.monthly);
                    setAnnualExtra(preset.annual);
                    setLumpSumAmount(0);
                  }}
                  className="px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs font-medium hover:border-[#14532D] hover:bg-[#14532D]/5 cursor-pointer min-h-10"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <SelectField
              label="Target Loan"
              value={targetLoan.id}
              onChange={(e) => setSelectedLoanId(e.target.value)}
            >
              {activeLoans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({formatINRCompact(l.outstandingPrincipal)} @ {l.currentRate}%)
                </option>
              ))}
            </SelectField>

            <SelectField
              label="Prepayment Approach"
              value={mode}
              onChange={(e) =>
                setMode(e.target.value as 'reduce_tenure' | 'reduce_emi')
              }
            >
              <option value="reduce_tenure">
                Reduce Tenure (Keep EMI Constant)
              </option>
              <option value="reduce_emi">
                Reduce EMI (Keep Tenure Constant)
              </option>
            </SelectField>

            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="One-Time Lump Sum (₹)"
                type="number"
                step={10000}
                value={lumpSumAmount}
                onChange={(e) =>
                  setLumpSumAmount(Number(e.target.value) || 0)
                }
              />
              <InputField
                label="At Month #"
                type="number"
                min={1}
                value={lumpSumMonth}
                onChange={(e) => setLumpSumMonth(Number(e.target.value) || 1)}
              />
              <InputField
                label="Monthly Extra (₹)"
                type="number"
                step={1000}
                value={monthlyExtra}
                onChange={(e) => setMonthlyExtra(Number(e.target.value) || 0)}
              />
              <InputField
                label="Quarterly Extra (₹)"
                type="number"
                step={5000}
                value={quarterlyExtra}
                onChange={(e) =>
                  setQuarterlyExtra(Number(e.target.value) || 0)
                }
              />
              <InputField
                label="Annual Extra (₹)"
                type="number"
                step={10000}
                value={annualExtra}
                onChange={(e) => setAnnualExtra(Number(e.target.value) || 0)}
              />
              <InputField
                label="Annual EMI Step-Up (%)"
                type="number"
                step={1}
                min={0}
                max={30}
                value={annualStepUpPercent}
                onChange={(e) =>
                  setAnnualStepUpPercent(Number(e.target.value) || 0)
                }
              />
            </div>

            <InputField
              label="Prepayment Penalty (%)"
              type="number"
              step={0.25}
              min={0}
              value={penaltyPercent}
              onChange={(e) => setPenaltyPercent(Number(e.target.value) || 0)}
            />
          </CardBody>
        </Card>

        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <KpiCard
              label="Net Interest Saved"
              value={formatINRCompact(result.netSavings)}
              subvalue={`Gross Saved: ${formatINRCompact(
                result.interestSaved
              )} · Penalty: ${formatINR(result.prepaymentPenalties)}`}
              trend="positive"
            />
            <KpiCard
              label="Tenure Reduction"
              value={`${result.monthsSaved} months saved`}
              subvalue={`${formatTenure(result.baselineMonths)} → ${formatTenure(
                result.revisedMonths
              )}`}
              trend="positive"
            />
            <KpiCard
              label="Revised Debt-Free Date"
              value={formatMonthYear(result.revisedDebtFreeDate)}
              subvalue={`vs Baseline: ${formatMonthYear(
                result.baselineDebtFreeDate
              )}`}
            />
            <KpiCard
              label="Revised EMI"
              value={formatINR(result.revisedEmi)}
              subvalue={`Original EMI: ${formatINR(targetLoan.currentEmi)}`}
            />
          </div>

          <Card>
            <CardHeader
              title="Before vs After Balance Trajectory"
              subtitle={`Full tenure (${
                chartGranularity === 'yearly' ? 'Yearly FY' : 'Monthly'
              }): Scheduled balance reduction`}
              action={
                <ChartGranularityToggle
                  value={chartGranularity}
                  onChange={setChartGranularity}
                />
              }
            />
            <CardBody className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                  <YAxis
                    tickFormatter={(v) => formatINRCompact(v)}
                    tick={{ fontSize: 11 }}
                    width={68}
                  />
                  <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area
                    type="monotone"
                    dataKey="baseline"
                    name="Without Prepayment"
                    stroke="#DC2626"
                    fill="#DC2626"
                    fillOpacity={0.1}
                  />
                  <Area
                    type="monotone"
                    dataKey="revised"
                    name="With Prepayment"
                    stroke="#16A34A"
                    fill="#16A34A"
                    fillOpacity={0.15}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Multi-Loan Payoff Priority Order"
              action={
                <select
                  className="h-8 px-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs"
                  value={debtStrategy}
                  onChange={(e) =>
                    setDebtStrategy(e.target.value as DebtStrategy)
                  }
                >
                  <option value="avalanche">Debt Avalanche (Highest Rate)</option>
                  <option value="snowball">Debt Snowball (Lowest Balance)</option>
                  <option value="highest_emi">Highest Monthly EMI First</option>
                </select>
              }
            />
            <CardBody className="space-y-2">
              {orderedLoans.map((l, idx) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-[var(--border-color)] text-xs tabular-nums"
                >
                  <div className="flex items-center gap-2.5">
                    <Badge variant="primary">#{idx + 1}</Badge>
                    <span className="font-medium">{l.name}</span>
                  </div>
                  <div className="flex items-center gap-4 text-[var(--text-secondary)]">
                    <span>{l.currentRate}%</span>
                    <span>{formatINRCompact(l.outstandingPrincipal)}</span>
                    <span>EMI {formatINR(l.currentEmi)}</span>
                  </div>
                </div>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
