'use client';

import React, { useMemo, useState } from 'react';
import { Trash2, Copy, Plus } from 'lucide-react';
import { useLoanStore } from '@/store/useLoanStore';
import {
  calculateEMI,
  formatINR,
  formatINRCompact,
  formatMonthYear,
  formatTenure,
  generateAmortisationSchedule,
  simulateRefinancing,
} from '@/lib/finance';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  InputField,
  PageHeader,
} from '@/components/ui/primitives';

export function ScenariosModule() {
  const {
    loans,
    selectedLoanIds,
    offers,
    charges,
    discountRate,
    scenarios,
    saveScenario,
    deleteScenario,
  } = useLoanStore();

  const activeLoans = useMemo(() => loans.filter((l) => !l.isArchived), [loans]);

  const generatePresetScenarios = () => {
    const presets: Array<{
      name: string;
      strategy: Parameters<typeof simulateRefinancing>[0]['strategy'];
      feeMode: 'upfront' | 'financed';
      loanIds: string[];
    }> = [
      {
        name: 'Continue Existing Loans (Baseline)',
        strategy: 'maintain_tenure_reduce_emi',
        feeMode: 'upfront',
        loanIds: [],
      },
      {
        name: 'Refinance Housing Loans Only',
        strategy: 'maintain_tenure_reduce_emi',
        feeMode: 'upfront',
        loanIds: activeLoans
          .filter((l) => l.category === 'home')
          .map((l) => l.id),
      },
      {
        name: 'Refinance All & Maintain EMI',
        strategy: 'maintain_emi_reduce_tenure',
        feeMode: 'upfront',
        loanIds: activeLoans.map((l) => l.id),
      },
      {
        name: 'Refinance All (Financed Charges)',
        strategy: 'maintain_tenure_reduce_emi',
        feeMode: 'financed',
        loanIds: activeLoans.map((l) => l.id),
      },
      {
        name: 'Accept Existing Lender Counteroffer',
        strategy: 'internal_rate_reduction',
        feeMode: 'upfront',
        loanIds: activeLoans.map((l) => l.id),
      },
    ];

    for (const p of presets) {
      if (p.loanIds.length === 0 && p.name.includes('Baseline')) {
        const res = simulateRefinancing({
          loans: activeLoans,
          selectedLoanIds: activeLoans.map((l) => l.id),
          offers,
          charges: [],
          strategy: 'maintain_tenure_reduce_emi',
          discountRate,
        });
        saveScenario({
          id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: p.name,
          createdAt: new Date().toISOString(),
          strategy: p.strategy,
          selectedLoanIds: activeLoans.map((l) => l.id),
          discountRate,
          feeMode: p.feeMode,
          summary: {
            monthlyEmi: res.existingTotalEmi,
            remainingTenureMonths: res.existingRemainingTenureMonths,
            totalInterest: res.existingFutureInterest,
            upfrontCharges: 0,
            totalCashOutflow: res.existingTotalOutflow,
            netSavings: 0,
            npvSavings: 0,
            securedDebt: activeLoans
              .filter((l) => l.isSecured)
              .reduce((s, l) => s + l.outstandingPrincipal, 0),
            debtFreeDate: res.existingDebtFreeDate,
          },
        });
        continue;
      }
      if (p.loanIds.length === 0) continue;
      const res = simulateRefinancing({
        loans: activeLoans,
        selectedLoanIds: p.loanIds,
        offers,
        charges: p.name.includes('Counteroffer') ? [] : charges,
        strategy: p.strategy,
        discountRate,
        feeMode: p.feeMode,
      });
      saveScenario({
        id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: p.name,
        createdAt: new Date().toISOString(),
        strategy: p.strategy,
        selectedLoanIds: p.loanIds,
        discountRate,
        feeMode: p.feeMode,
        summary: {
          monthlyEmi: res.proposedTotalEmi,
          remainingTenureMonths: res.proposedTenureMonths,
          totalInterest: res.proposedFutureInterest,
          upfrontCharges: res.totalUpfrontCharges,
          totalCashOutflow: res.totalProposedOutflow,
          netSavings: res.netLifetimeSavings,
          npvSavings: res.npvSavings,
          securedDebt: res.proposedPrincipalWithFinancedFees,
          debtFreeDate: res.proposedDebtFreeDate,
        },
      });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Saved Scenarios Comparison"
        description="Compare multiple refinancing, fee-financing, and retention strategies side-by-side."
        actions={
          <Button size="sm" onClick={generatePresetScenarios}>
            <Plus className="w-4 h-4" />
            Generate Benchmark Scenarios
          </Button>
        }
      />

      {scenarios.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-xs text-[var(--text-secondary)] mb-4">
            No saved scenarios yet. Save one from the Refinancing Studio or generate
            standard benchmark scenarios.
          </p>
          <Button size="sm" onClick={generatePresetScenarios}>
            Generate Benchmark Scenarios
          </Button>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-2.5">Scenario Name</th>
                  <th className="px-4 py-2.5 text-right">Monthly EMI</th>
                  <th className="px-4 py-2.5 text-right">Tenure</th>
                  <th className="px-4 py-2.5 text-right">Total Interest</th>
                  <th className="px-4 py-2.5 text-right">Upfront Fees</th>
                  <th className="px-4 py-2.5 text-right">Total Outflow</th>
                  <th className="px-4 py-2.5 text-right">Net Savings</th>
                  <th className="px-4 py-2.5 text-right">NPV Savings</th>
                  <th className="px-4 py-2.5 text-right">Debt-Free</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)] tabular-nums">
                {scenarios.map((sc) => (
                  <tr key={sc.id} className="hover:bg-[var(--bg-subtle)]/40">
                    <td className="px-4 py-2.5 font-medium">{sc.name}</td>
                    <td className="px-4 py-2.5 text-right">
                      {formatINR(sc.summary.monthlyEmi)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatTenure(sc.summary.remainingTenureMonths)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatINRCompact(sc.summary.totalInterest)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatINR(sc.summary.upfrontCharges)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatINRCompact(sc.summary.totalCashOutflow)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Badge
                        variant={
                          sc.summary.netSavings > 0
                            ? 'positive'
                            : sc.summary.netSavings < 0
                            ? 'negative'
                            : 'neutral'
                        }
                      >
                        {formatINRCompact(sc.summary.netSavings)}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">
                      {formatINRCompact(sc.summary.npvSavings)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatMonthYear(sc.summary.debtFreeDate)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() =>
                            saveScenario({
                              ...sc,
                              id: `sc-${Date.now()}`,
                              name: `${sc.name} (Copy)`,
                            })
                          }
                          className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                          title="Duplicate"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteScenario(sc.id)}
                          className="p-1 text-[var(--text-secondary)] hover:text-[#DC2626] cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export function LoanComparisonModule() {
  const [offers, setOffers] = useState([
    {
      name: 'Offer A — Public Sector Bank',
      principal: 7_287_809,
      rate: 7.75,
      tenure: 216,
      processingFee: 10000,
    },
    {
      name: 'Offer B — Private HFC (BHFL)',
      principal: 7_287_809,
      rate: 7.7,
      tenure: 216,
      processingFee: 25000,
    },
    {
      name: 'Offer C — Shorter Tenure',
      principal: 7_287_809,
      rate: 7.85,
      tenure: 180,
      processingFee: 15000,
    },
  ]);

  const computed = offers.map((o) => {
    const emi = calculateEMI(o.principal, o.rate, o.tenure);
    const sch = generateAmortisationSchedule({
      principal: o.principal,
      annualRate: o.rate,
      tenureMonths: o.tenure,
    });
    const totalInt = sch.reduce((s, r) => s + r.interestComponent, 0);
    return {
      ...o,
      emi,
      totalInt,
      totalCost: o.principal + totalInt + o.processingFee,
    };
  });

  const bestTotalCost = Math.min(...computed.map((c) => c.totalCost));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Side-by-Side Loan Offer Comparison"
        description="Compare up to three lender offers on EMI, total interest, upfront fees, and lifetime borrowing cost."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {computed.map((o, idx) => (
          <Card
            key={idx}
            className={
              o.totalCost === bestTotalCost ? 'border-[#16A34A]' : undefined
            }
          >
            <CardHeader
              title={o.name}
              action={
                o.totalCost === bestTotalCost ? (
                  <Badge variant="positive">Lowest Cost</Badge>
                ) : null
              }
            />
            <CardBody className="space-y-3 text-xs">
              <InputField
                label="Offer Label"
                value={o.name}
                onChange={(e) => {
                  const next = [...offers];
                  next[idx] = { ...next[idx], name: e.target.value };
                  setOffers(next);
                }}
              />
              <div className="grid grid-cols-2 gap-2">
                <InputField
                  label="Principal (₹)"
                  type="number"
                  value={o.principal}
                  onChange={(e) => {
                    const next = [...offers];
                    next[idx] = {
                      ...next[idx],
                      principal: Number(e.target.value) || 0,
                    };
                    setOffers(next);
                  }}
                />
                <InputField
                  label="Rate (%)"
                  type="number"
                  step={0.05}
                  value={o.rate}
                  onChange={(e) => {
                    const next = [...offers];
                    next[idx] = {
                      ...next[idx],
                      rate: Number(e.target.value) || 0,
                    };
                    setOffers(next);
                  }}
                />
                <InputField
                  label="Tenure (Mos)"
                  type="number"
                  value={o.tenure}
                  onChange={(e) => {
                    const next = [...offers];
                    next[idx] = {
                      ...next[idx],
                      tenure: Number(e.target.value) || 12,
                    };
                    setOffers(next);
                  }}
                />
                <InputField
                  label="Fees (₹)"
                  type="number"
                  value={o.processingFee}
                  onChange={(e) => {
                    const next = [...offers];
                    next[idx] = {
                      ...next[idx],
                      processingFee: Number(e.target.value) || 0,
                    };
                    setOffers(next);
                  }}
                />
              </div>

              <div className="pt-3 border-t border-[var(--border-color)] space-y-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Monthly EMI</span>
                  <span className="font-semibold">{formatINR(o.emi)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Total Interest</span>
                  <span>{formatINRCompact(o.totalInt)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Total Lifetime Cost</span>
                  <span>{formatINRCompact(o.totalCost)}</span>
                </div>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
    </div>
  );
}
