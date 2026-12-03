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
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
} from 'recharts';
import {
  BookmarkPlus,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Square,
} from 'lucide-react';
import { useLoanStore } from '@/store/useLoanStore';
import {
  calculateEMI,
  calculateFeesBreakdown,
  formatINR,
  formatINRCompact,
  formatMonthYear,
  formatPercent,
  formatTenure,
  simulateRefinancing,
  summarizeYearlySchedule,
  SUPPORTED_LENDERS,
  SUPPORTED_STATES,
  type CostScenarioMode,
  type RefinanceStrategy,
} from '@/lib/finance';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ChartGranularityToggle,
  InputField,
  KpiCard,
  PageHeader,
  SelectField,
} from '@/components/ui/primitives';

const STRATEGIES: Array<{ id: RefinanceStrategy; label: string }> = [
  { id: 'maintain_tenure_reduce_emi', label: 'A. Maintain Tenure & Reduce EMI' },
  { id: 'maintain_emi_reduce_tenure', label: 'B. Maintain Existing EMI & Reduce Tenure' },
  { id: 'custom_emi', label: 'C. Custom Target EMI' },
  { id: 'custom_tenure', label: 'D. Custom Target Tenure' },
  { id: 'consolidate_all', label: 'E. Consolidate Selected into One Facility' },
  { id: 'refinance_selected', label: 'F. Refinance Selected Loans Separately' },
  { id: 'redirect_household_emi', label: 'G. Redirect Freed EMI to Other Debt' },
  { id: 'internal_rate_reduction', label: 'H. Compare Existing Lender Counteroffer' },
];

export function RefinancingModule() {
  const {
    loans,
    selectedLoanIds,
    toggleLoanSelection,
    offers,
    updateOffer,
    charges,
    strategy,
    setStrategy,
    customEmi,
    setCustomEmi,
    customTenureMonths,
    setCustomTenureMonths,
    discountRate,
    setDiscountRate,
    feeMode,
    setFeeMode,
    existingLenderId,
    proposedLenderId,
    propertyState,
    costScenario,
    separateMortgageInstruments,
    setAutoChargeContext,
    chartGranularity,
    setChartGranularity,
    saveScenario,
    setActiveModule,
  } = useLoanStore();

  const [chargesExpanded, setChargesExpanded] = useState(false);

  const activeLoans = useMemo(() => loans.filter((l) => !l.isArchived), [loans]);

  const targetLoans = useMemo(
    () =>
      selectedLoanIds.length > 0
        ? activeLoans.filter((l) => selectedLoanIds.includes(l.id))
        : activeLoans,
    [activeLoans, selectedLoanIds]
  );

  const feesBreakdown = useMemo(
    () => calculateFeesBreakdown(charges, targetLoans, feeMode),
    [charges, targetLoans, feeMode]
  );

  const result = useMemo(
    () =>
      simulateRefinancing({
        loans: activeLoans,
        selectedLoanIds,
        offers,
        charges,
        strategy,
        customEmi,
        customTenureMonths,
        discountRate,
        feeMode,
      }),
    [
      activeLoans,
      selectedLoanIds,
      offers,
      charges,
      strategy,
      customEmi,
      customTenureMonths,
      discountRate,
      feeMode,
    ]
  );

  const cumulativeChartData = useMemo(() => {
    if (chartGranularity === 'yearly') {
      const exYearly = summarizeYearlySchedule(result.existingSchedule);
      const prYearly = summarizeYearlySchedule(result.proposedSchedule);
      const exMap = new Map(
        exYearly.map((y) => [
          y.financialYear,
          y.rows[y.rows.length - 1]?.cumulativeInterest ?? 0,
        ])
      );
      const prMap = new Map(
        prYearly.map((y) => [
          y.financialYear,
          y.rows[y.rows.length - 1]?.cumulativeInterest ?? 0,
        ])
      );
      const allFys = Array.from(
        new Set([
          ...exYearly.map((y) => y.financialYear),
          ...prYearly.map((y) => y.financialYear),
        ])
      );
      return allFys.map((fy) => ({
        label: fy.replace('FY ', ''),
        exInterest: exMap.has(fy) ? Math.round(exMap.get(fy)!) : undefined,
        prInterest: prMap.has(fy) ? Math.round(prMap.get(fy)!) : undefined,
      }));
    }

    const maxLen = Math.max(
      result.existingSchedule.length,
      result.proposedSchedule.length
    );
    const pts = [];
    for (let i = 0; i < maxLen; i++) {
      const ex = result.existingSchedule[i];
      const pr = result.proposedSchedule[i];
      pts.push({
        label: ex?.date || pr?.date || `M${i + 1}`,
        exInterest: ex ? Math.round(ex.cumulativeInterest) : undefined,
        prInterest: pr ? Math.round(pr.cumulativeInterest) : undefined,
      });
    }
    return pts;
  }, [result, chartGranularity]);

  const breakEvenChartData = useMemo(() => {
    const horizon = Math.min(
      Math.max(result.existingSchedule.length, result.proposedSchedule.length),
      Math.max(48, (result.economicBreakEvenMonths || 24) + 24)
    );
    const pts = [];
    let cumNet = -result.totalUpfrontCharges;
    for (let i = 0; i < horizon; i++) {
      const exOut = result.existingSchedule[i]
        ? result.existingSchedule[i].scheduledEmi +
          result.existingSchedule[i].applicableCharges
        : 0;
      const prOut = result.proposedSchedule[i]
        ? result.proposedSchedule[i].scheduledEmi +
          result.proposedSchedule[i].applicableCharges
        : 0;
      cumNet += exOut - prOut;
      if (i % 3 === 0 || i === horizon - 1) {
        pts.push({
          label: `M${i + 1}`,
          netCashSaved: Math.round(cumNet),
        });
      }
    }
    return pts;
  }, [result]);

  const beforeAfterBarData = useMemo(
    () => [
      {
        name: 'Total Interest',
        existing: Math.round(result.existingFutureInterest),
        proposed: Math.round(result.proposedFutureInterest),
      },
      {
        name: 'Total Outflow',
        existing: Math.round(result.existingTotalOutflow),
        proposed: Math.round(result.totalProposedOutflow),
      },
    ],
    [result]
  );

  // 2D Rate vs Tenure sensitivity matrix for selected total principal
  const heatmapData = useMemo(() => {
    const baseRate =
      result.perLoanComparison[0]?.proposedRate || 7.7;
    const rates = [
      baseRate - 0.5,
      baseRate,
      baseRate + 0.5,
      baseRate + 1.0,
      baseRate + 1.5,
    ].map((r) => Math.max(0.5, Number(r.toFixed(2))));
    const tenures = [120, 150, 180, 210, 240];
    return {
      rates,
      tenures,
      rows: rates.map((r) => ({
        rate: r,
        cells: tenures.map((t) => {
          const emi = calculateEMI(
            result.proposedPrincipalWithFinancedFees,
            r,
            t
          );
          const totalInt =
            emi * t - result.proposedPrincipalWithFinancedFees;
          const netSav =
            result.existingFutureInterest -
            totalInt -
            result.totalRefinancingExpenses;
          return { tenure: t, emi, netSav };
        }),
      })),
    };
  }, [result]);

  const handleSaveScenario = () => {
    const label =
      STRATEGIES.find((s) => s.id === strategy)?.label.slice(3) || strategy;
    saveScenario({
      id: `sc-${Date.now()}`,
      name: `${label} (${feeMode})`,
      createdAt: new Date().toISOString(),
      strategy,
      selectedLoanIds,
      discountRate,
      feeMode,
      summary: {
        monthlyEmi: result.proposedTotalEmi,
        remainingTenureMonths: result.proposedTenureMonths,
        totalInterest: result.proposedFutureInterest,
        upfrontCharges: result.totalUpfrontCharges,
        totalCashOutflow: result.totalProposedOutflow,
        netSavings: result.netLifetimeSavings,
        npvSavings: result.npvSavings,
        securedDebt: result.proposedPrincipalWithFinancedFees,
        debtFreeDate: result.proposedDebtFreeDate,
      },
    });
    setActiveModule('scenarios');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Advanced Refinancing Studio"
        description="Compare existing loans against balance-transfer offers with NPV, economic break-even, and fee-financing analysis."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveModule('charges')}
            >
              Configure Charges ({formatINRCompact(result.totalRefinancingExpenses)})
            </Button>
            <Button size="sm" onClick={handleSaveScenario}>
              <BookmarkPlus className="w-4 h-4" />
              Save Scenario
            </Button>
          </>
        }
      />

      {/* Strategy & Controls Bar */}
      <Card>
        <CardBody className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <SelectField
            label="Refinancing Strategy"
            value={strategy}
            onChange={(e) => setStrategy(e.target.value as RefinanceStrategy)}
          >
            {STRATEGIES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Fee Payment Mode"
            value={feeMode}
            onChange={(e) =>
              setFeeMode(e.target.value as 'upfront' | 'financed' | 'mixed')
            }
          >
            <option value="upfront">Pay All Charges Upfront</option>
            <option value="financed">Finance All Charges in Loan</option>
            <option value="mixed">Per-Charge Setting</option>
          </SelectField>

          <InputField
            label="NPV Discount Rate (% p.a.)"
            type="number"
            step={0.25}
            min={0}
            max={20}
            value={discountRate}
            onChange={(e) => setDiscountRate(Number(e.target.value) || 0)}
          />

          {strategy === 'custom_emi' ? (
            <InputField
              label="Custom Target EMI (₹)"
              type="number"
              step={1000}
              value={customEmi}
              onChange={(e) => setCustomEmi(Number(e.target.value) || 0)}
            />
          ) : strategy === 'custom_tenure' ? (
            <InputField
              label="Custom Tenure (Months)"
              type="number"
              min={1}
              max={360}
              value={customTenureMonths}
              onChange={(e) =>
                setCustomTenureMonths(Number(e.target.value) || 12)
              }
            />
          ) : (
            <div className="flex flex-col justify-end">
              <div className="text-[11px] text-[var(--text-secondary)]">
                Selected Loans
              </div>
              <div className="text-sm font-semibold mt-1">
                {selectedLoanIds.length} of {activeLoans.length} active
              </div>
            </div>
          )}
        </CardBody>

        {/* Automatic Lender & State Charges Context */}
        <div className="px-5 py-3.5 border-t border-[var(--border-color)] bg-[var(--bg-subtle)]/40 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <SelectField
            label="Existing Lender"
            value={existingLenderId}
            onChange={(e) =>
              setAutoChargeContext({ existingLenderId: e.target.value })
            }
          >
            {SUPPORTED_LENDERS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Proposed Lender"
            value={proposedLenderId}
            onChange={(e) =>
              setAutoChargeContext({ proposedLenderId: e.target.value })
            }
          >
            {SUPPORTED_LENDERS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Property State"
            value={propertyState}
            onChange={(e) =>
              setAutoChargeContext({ propertyState: e.target.value })
            }
          >
            {SUPPORTED_STATES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Cost Scenario"
            value={costScenario}
            onChange={(e) =>
              setAutoChargeContext({
                costScenario: e.target.value as CostScenarioMode,
              })
            }
          >
            <option value="low_cost">Low-Cost (With Waivers)</option>
            <option value="illustrative">Illustrative Negotiated</option>
            <option value="published_ceiling">Published-Ceiling Stress</option>
          </SelectField>

          <div className="flex flex-col justify-end">
            <label className="flex items-center gap-2 text-xs cursor-pointer py-2">
              <input
                type="checkbox"
                checked={separateMortgageInstruments}
                onChange={(e) =>
                  setAutoChargeContext({
                    separateMortgageInstruments: e.target.checked,
                  })
                }
              />
              <span>Separate mortgage deeds</span>
            </label>
          </div>
        </div>
      </Card>

      {/* Streamlined Charges Summary Strip (4 Key Metrics Only) + Expandable Breakdown */}
      <Card>
        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <div className="text-xs text-[var(--text-secondary)]">
                Estimated Total Transfer Expenses
              </div>
              <div className="text-lg font-semibold tabular-nums mt-0.5">
                {formatINR(result.totalRefinancingExpenses)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-secondary)]">
                Charges as % of Borrowing
              </div>
              <div className="text-lg font-semibold tabular-nums mt-0.5">
                {result.existingTotalPrincipal > 0
                  ? formatPercent(
                      (result.totalRefinancingExpenses /
                        result.existingTotalPrincipal) *
                        100
                    )
                  : '0.00%'}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-secondary)]">
                Net Savings After Expenses
              </div>
              <div
                className={`text-lg font-semibold tabular-nums mt-0.5 ${
                  result.netLifetimeSavings >= 0
                    ? 'text-[#16A34A]'
                    : 'text-[#DC2626]'
                }`}
              >
                {formatINRCompact(result.netLifetimeSavings)}
              </div>
            </div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Verification Status
                </div>
                <div className="mt-1">
                  <Badge
                    variant={
                      costScenario === 'published_ceiling'
                        ? 'warning'
                        : costScenario === 'low_cost'
                        ? 'positive'
                        : 'primary'
                    }
                  >
                    {costScenario === 'published_ceiling'
                      ? 'Published-Ceiling Stress'
                      : costScenario === 'low_cost'
                      ? 'Low-Cost Waiver Estimate'
                      : 'Illustrative + Statutory'}
                  </Badge>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setChargesExpanded(!chargesExpanded)}
              >
                {chargesExpanded ? (
                  <>
                    Hide Details <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    Itemised ({feesBreakdown.items.length}){' '}
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </Button>
            </div>
          </div>

          {costScenario === 'published_ceiling' && (
            <div className="text-[11px] text-[var(--text-secondary)] bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl px-3 py-2">
              Published-ceiling stress scenario uses official maximum fee caps. It is not
              an absolute worst case because incidental or unverified expenses may differ.
            </div>
          )}

          {chargesExpanded && (
            <div className="pt-3 border-t border-[var(--border-color)] grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8 overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-3 py-2">Charge</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Base</th>
                      <th className="px-3 py-2 text-right">GST</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2 text-right">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-color)] tabular-nums">
                    {feesBreakdown.items.map((item) => (
                      <tr key={item.charge.id}>
                        <td className="px-3 py-2 font-medium">
                          {item.charge.name}
                        </td>
                        <td className="px-3 py-2">
                          <Badge
                            variant={
                              item.charge.verificationStatus === 'published_fixed' ||
                              item.charge.verificationStatus === 'statutory'
                                ? 'positive'
                                : item.charge.verificationStatus ===
                                  'verification_required'
                                ? 'warning'
                                : 'neutral'
                            }
                          >
                            {(item.charge.verificationStatus || 'illustrative').replace(
                              '_',
                              ' '
                            )}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right">
                          {formatINR(item.baseAmount)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {formatINR(item.gstAmount)}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {formatINR(item.totalAmount)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {item.charge.sourceUrl ? (
                            <a
                              href={item.charge.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[#175873] dark:text-[#3DA59C] hover:underline"
                            >
                              View Source <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-[var(--text-secondary)]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-4 h-56">
                <div className="text-xs font-semibold mb-1">
                  Charges Distribution
                </div>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[
                      {
                        name: 'Lender',
                        amount: Math.round(feesBreakdown.byPayerGroup.lenderFees),
                      },
                      {
                        name: 'Govt/MODT',
                        amount: Math.round(
                          feesBreakdown.byPayerGroup.governmentFees
                        ),
                      },
                      {
                        name: 'Exit Fees',
                        amount: Math.round(
                          feesBreakdown.byPayerGroup.existingExitFees
                        ),
                      },
                      {
                        name: 'Other',
                        amount: Math.round(
                          feesBreakdown.byPayerGroup.otherExpenses
                        ),
                      },
                    ]}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border-color)"
                    />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis
                      tickFormatter={(v) => formatINRCompact(v)}
                      tick={{ fontSize: 10 }}
                      width={52}
                    />
                    <RechartsTooltip
                      formatter={(v) => formatINR(Number(v ?? 0))}
                    />
                    <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                      <Cell fill="#175873" />
                      <Cell fill="#3DA59C" />
                      <Cell fill="#D97706" />
                      <Cell fill="#64748B" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Loan Selection & Proposed Offers */}
      <Card>
        <CardHeader
          title="Select Loans & Configure Proposed Offers"
          subtitle="Toggle loans to include and set proposed interest rates, tenures, or internal retention counteroffers"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-2.5">Include</th>
                <th className="px-4 py-2.5">Loan Facility</th>
                <th className="px-4 py-2.5 text-right">Outstanding</th>
                <th className="px-4 py-2.5 text-right">Current Rate</th>
                <th className="px-4 py-2.5 text-right">Current EMI</th>
                <th className="px-4 py-2.5">Proposed Lender</th>
                <th className="px-4 py-2.5">Proposed Rate (%)</th>
                <th className="px-4 py-2.5">Retention Rate (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)] tabular-nums">
              {activeLoans.map((l) => {
                const selected = selectedLoanIds.includes(l.id);
                const offer = offers[l.id] || {
                  loanId: l.id,
                  newLender: 'BHFL',
                  proposedRate: Math.max(0.5, l.currentRate - 1),
                  proposedTenureMonths: l.remainingTenureMonths,
                  rateType: 'floating' as const,
                };
                return (
                  <tr
                    key={l.id}
                    className={selected ? 'bg-[#175873]/5' : 'opacity-65'}
                  >
                    <td className="px-4 py-2.5">
                      <button
                        onClick={() => toggleLoanSelection(l.id)}
                        className="cursor-pointer text-[#175873] dark:text-[#3DA59C]"
                        aria-label={`Select ${l.name}`}
                      >
                        {selected ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{l.name}</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {l.lender} · {l.remainingTenureMonths}m left
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">
                      {formatINR(l.outstandingPrincipal)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatPercent(l.currentRate)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatINR(l.currentEmi)}
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        className="h-8 px-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs w-36"
                        value={offer.newLender}
                        onChange={(e) =>
                          updateOffer(l.id, { newLender: e.target.value })
                        }
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="number"
                        step={0.05}
                        className="h-8 px-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs w-20 tabular-nums"
                        value={offer.proposedRate}
                        onChange={(e) =>
                          updateOffer(l.id, {
                            proposedRate: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="number"
                        step={0.05}
                        className="h-8 px-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs w-20 tabular-nums"
                        value={offer.internalRetentionRate ?? offer.proposedRate + 0.4}
                        onChange={(e) =>
                          updateOffer(l.id, {
                            internalRetentionRate: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Plain-English Bottom Line Verdict */}
      <Card
        className={`p-4 ${
          result.netLifetimeSavings >= 0
            ? 'border-[#16A34A]/40 bg-emerald-50/40 dark:bg-emerald-950/20'
            : 'border-[#DC2626]/40 bg-red-50/40 dark:bg-red-950/20'
        }`}
      >
        <div className="text-xs sm:text-sm leading-relaxed">
          <strong
            className={
              result.netLifetimeSavings >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
            }
          >
            Bottom Line:{' '}
          </strong>
          {result.netLifetimeSavings >= 0 ? (
            <>
              Refinancing the selected loan(s) saves{' '}
              <strong>{formatINRCompact(result.netLifetimeSavings)}</strong> net after
              paying{' '}
              <strong>{formatINR(result.totalRefinancingExpenses)}</strong> in
              transfer fees.
              {result.simplePaybackMonths !== null && result.simplePaybackMonths > 0
                ? ` Your monthly EMI savings recover the transfer fees in ${result.simplePaybackMonths} months.`
                : ''}
            </>
          ) : (
            <>
              Under these terms, refinancing costs{' '}
              <strong>
                {formatINRCompact(Math.abs(result.netLifetimeSavings))} more
              </strong>{' '}
              than keeping your current loans (due to transfer fees or a longer
              repayment tenure).
            </>
          )}
        </div>
      </Card>

      {/* Core Results KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          label="Net Lifetime Savings"
          value={formatINRCompact(result.netLifetimeSavings)}
          subvalue={`Gross Interest Saved: ${formatINRCompact(result.grossInterestSavings)}`}
          helpText="Your true profit: total interest saved minus all bank, legal, and stamp-duty fees."
          trend={result.netLifetimeSavings >= 0 ? 'positive' : 'negative'}
        />
        <KpiCard
          label="Today's Value of Savings (NPV)"
          value={formatINRCompact(result.npvSavings)}
          subvalue={`Discounted at ${discountRate}% p.a.`}
          helpText="What your future monthly savings are worth in today's rupees."
          trend={result.npvSavings >= 0 ? 'positive' : 'negative'}
        />
        <KpiCard
          label="Monthly EMI Change"
          value={formatINR(result.proposedTotalEmi)}
          subvalue={`vs ${formatINR(result.existingTotalEmi)} (${
            result.monthlyEmiSavings >= 0 ? 'saves ' : '+'
          }${formatINR(Math.abs(result.monthlyEmiSavings))}/mo)`}
          helpText="How much your monthly instalment goes up or down after switching."
          trend={result.monthlyEmiSavings >= 0 ? 'positive' : 'neutral'}
        />
        <KpiCard
          label="Break-Even & Tenure"
          value={
            result.economicBreakEvenMonths !== null
              ? `${result.economicBreakEvenMonths} mos break-even`
              : 'No break-even'
          }
          subvalue={`Fee recovery: ${
            result.simplePaybackMonths !== null
              ? `${result.simplePaybackMonths} mos`
              : 'N/A'
          } · ${result.monthsSaved >= 0 ? `Saves ${result.monthsSaved} mos` : `+${Math.abs(result.monthsSaved)} mos`}`}
          helpText="How many months it takes for your savings to pay back the upfront transfer fees."
        />
      </div>

      {/* Visual Before vs After & Break-Even Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader
            title="Before vs After Cost Comparison"
            subtitle="Visual comparison of total interest and total cash outflow"
          />
          <CardBody className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={beforeAfterBarData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(v)}
                  tick={{ fontSize: 11 }}
                  width={68}
                />
                <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="existing" name="Keep Existing" fill="#DC2626" radius={[6, 6, 0, 0]} />
                <Bar dataKey="proposed" name="Refinance" fill="#3DA59C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Fee Break-Even Timeline"
            subtitle="Cumulative net cash saved (crosses ₹0 when transfer fees are recovered)"
          />
          <CardBody className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={breakEvenChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(v)}
                  tick={{ fontSize: 11 }}
                  width={68}
                />
                <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                <ReferenceLine y={0} stroke="#64748B" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="netCashSaved"
                  name="Net Cash Saved"
                  stroke="#16A34A"
                  fill="#16A34A"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>

      {/* Before vs After Summary & Per-Loan Incremental Benefit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader
            title="Before vs After Comparison"
            subtitle="Financed charges are included in proposed principal without double-counting"
          />
          <CardBody className="space-y-2.5 text-xs tabular-nums">
            {[
              ['Existing Principal', formatINR(result.existingTotalPrincipal)],
              [
                'Proposed Principal (incl. Financed Fees)',
                formatINR(result.proposedPrincipalWithFinancedFees),
              ],
              ['Upfront Refinancing Charges', formatINR(result.totalUpfrontCharges)],
              ['Existing Future Interest', formatINR(result.existingFutureInterest)],
              ['Proposed Future Interest', formatINR(result.proposedFutureInterest)],
              ['Existing Total Outflow', formatINR(result.existingTotalOutflow)],
              ['Proposed Total Outflow', formatINR(result.totalProposedOutflow)],
              [
                'Debt-Free Date',
                `${formatMonthYear(result.existingDebtFreeDate)} → ${formatMonthYear(
                  result.proposedDebtFreeDate
                )}`,
              ],
            ].map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between py-1.5 border-b border-[var(--border-color)] last:border-0"
              >
                <span className="text-[var(--text-secondary)]">{k}</span>
                <span className="font-semibold">{v}</span>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Incremental Benefit per Loan"
            subtitle="Evaluate whether refinancing each individual loan adds net positive value"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-2">Loan</th>
                  <th className="px-4 py-2 text-right">Rate</th>
                  <th className="px-4 py-2 text-right">Gross Saved</th>
                  <th className="px-4 py-2 text-right">Charges</th>
                  <th className="px-4 py-2 text-right">Net Benefit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)] tabular-nums">
                {result.perLoanComparison.map((p) => (
                  <tr key={p.loanId}>
                    <td className="px-4 py-2.5 font-medium">{p.loanName}</td>
                    <td className="px-4 py-2.5 text-right">
                      {p.existingRate}% → {p.proposedRate}%
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatINRCompact(p.grossSavings)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatINRCompact(p.allocatedCharges)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold">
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

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader
            title="Cumulative Interest Comparison"
            subtitle={`Full tenure (${
              chartGranularity === 'yearly' ? 'Yearly FY' : 'Monthly'
            }): Existing vs Proposed`}
            action={
              <ChartGranularityToggle
                value={chartGranularity}
                onChange={setChartGranularity}
              />
            }
          />
          <CardBody className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cumulativeChartData}>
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
                  dataKey="exInterest"
                  name="Existing Cumulative Interest"
                  stroke="#DC2626"
                  fill="#DC2626"
                  fillOpacity={0.1}
                />
                <Area
                  type="monotone"
                  dataKey="prInterest"
                  name="Proposed Cumulative Interest"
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
            title="Rate vs Tenure Net Savings Heatmap"
            subtitle="Net savings across proposed interest rates and tenures"
          />
          <CardBody className="overflow-x-auto">
            <table className="w-full text-[11px] text-center tabular-nums">
              <thead>
                <tr className="text-[var(--text-secondary)]">
                  <th className="py-1.5 text-left">Rate \ Tenure</th>
                  {heatmapData.tenures.map((t) => (
                    <th key={t} className="py-1.5">
                      {formatTenure(t)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmapData.rows.map((row) => (
                  <tr key={row.rate}>
                    <td className="py-1.5 text-left font-medium">
                      {row.rate.toFixed(2)}%
                    </td>
                    {row.cells.map((c) => {
                      const pos = c.netSav >= 0;
                      return (
                        <td key={c.tenure} className="p-1">
                          <div
                            className={`rounded-lg py-1.5 px-1 font-medium ${
                              pos
                                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                            }`}
                          >
                            {formatINRCompact(c.netSav)}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
