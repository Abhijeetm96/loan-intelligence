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
  AlertTriangle,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ShieldAlert,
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

export function RefinancingModule() {
  const {
    uiMode,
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
  const [advancedExpanded, setAdvancedExpanded] = useState(uiMode === 'advanced');

  // Simple Step 2 quick offer state synced to selected loans
  const [quickProposedRate, setQuickProposedRate] = useState<number>(() => {
    const firstId = selectedLoanIds[0] || loans[0]?.id;
    return firstId && offers[firstId]?.proposedRate
      ? offers[firstId].proposedRate
      : 7.7;
  });

  const activeLoans = useMemo(() => loans.filter((l) => !l.isArchived), [loans]);

  const targetLoans = useMemo(
    () => activeLoans.filter((l) => selectedLoanIds.includes(l.id)),
    [activeLoans, selectedLoanIds]
  );

  const needsPropertyState = useMemo(
    () => targetLoans.some((l) => l.isSecured || proposedLenderId === 'bhfl'),
    [targetLoans, proposedLenderId]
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

  const handleProposedLenderChange = (lenderId: string) => {
    const lenderObj = SUPPORTED_LENDERS.find((l) => l.id === lenderId);
    setAutoChargeContext({ proposedLenderId: lenderId });
    for (const l of targetLoans) {
      updateOffer(l.id, {
        newLender: lenderObj?.shortName || 'Proposed Lender',
        proposedRate: quickProposedRate,
        proposedTenureMonths: l.remainingTenureMonths,
        isSecured: l.isSecured || lenderId === 'bhfl',
      });
    }
  };

  const handleQuickRateChange = (rate: number) => {
    setQuickProposedRate(rate);
    for (const l of targetLoans) {
      updateOffer(l.id, {
        proposedRate: rate,
        proposedTenureMonths:
          offers[l.id]?.proposedTenureMonths || l.remainingTenureMonths,
      });
    }
  };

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
        name: 'Total Repayment',
        existing: Math.round(result.existingTotalOutflow),
        proposed: Math.round(result.totalProposedOutflow),
      },
    ],
    [result]
  );

  const heatmapData = useMemo(() => {
    const baseRate = result.perLoanComparison[0]?.proposedRate || 7.7;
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
          const totalInt = emi * t - result.proposedPrincipalWithFinancedFees;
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
    saveScenario({
      id: `sc-${Date.now()}`,
      name: `Switch & Save (${strategy.replace(/_/g, ' ')})`,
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

  if (activeLoans.length === 0) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Switch & Save"
          description="Compare your current loans against a new lender offer."
        />
        <Card className="p-8 text-center max-w-lg mx-auto">
          <p className="text-sm font-medium">Add a loan first to check switching savings</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1 mb-4">
            Once you add at least one loan, we will automatically estimate lender &amp;
            state charges and calculate your net savings.
          </p>
          <Button onClick={() => setActiveModule('loans')}>Go to My Loans</Button>
        </Card>
      </div>
    );
  }

  const isLowerEmiHigherCost =
    result.monthlyEmiSavings > 0 && result.netLifetimeSavings < 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Switch & Save"
        description="Follow 3 quick steps to see if switching lenders actually saves you money after all fees."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveModule('checklist')}
            >
              Verification Checklist
            </Button>
            {result.hasSelection && (
              <Button size="sm" onClick={handleSaveScenario}>
                <BookmarkPlus className="w-4 h-4" />
                Save Scenario
              </Button>
            )}
          </div>
        }
      />

      {/* STEP 1: Select Loans */}
      <Card>
        <CardHeader
          title="Step 1 · Which loans do you want to switch?"
          subtitle="Tap to select or unselect loans"
        />
        <CardBody className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {activeLoans.map((l) => {
            const selected = selectedLoanIds.includes(l.id);
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => toggleLoanSelection(l.id)}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  selected
                    ? 'border-[#14532D] bg-[#14532D]/[0.05] dark:border-[#22C55E]'
                    : 'border-[var(--border-color)] opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">{l.name}</div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {l.lender}
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                      selected
                        ? 'bg-[#14532D] border-[#14532D] text-white dark:bg-[#16A34A]'
                        : 'border-[var(--border-color)]'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3" />}
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[var(--border-color)] grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Amount you owe
                    </div>
                    <div className="font-semibold">
                      {formatINRCompact(l.outstandingPrincipal)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Rate &amp; EMI
                    </div>
                    <div className="font-semibold">
                      {formatPercent(l.currentRate)} · {formatINR(l.currentEmi)}
                    </div>
                  </div>
                  <div className="col-span-2 text-[11px] text-[var(--text-secondary)]">
                    Time left: {formatTenure(l.remainingTenureMonths)}
                  </div>
                </div>
              </button>
            );
          })}
        </CardBody>
      </Card>

      {/* STEP 2: Enter the new offer */}
      <Card>
        <CardHeader
          title="Step 2 · Enter the new lender offer"
          subtitle="We automatically pull published lender & state charges for you"
        />
        <CardBody className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <SelectField
            label="Proposed New Lender"
            value={proposedLenderId}
            onChange={(e) => handleProposedLenderChange(e.target.value)}
          >
            {SUPPORTED_LENDERS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </SelectField>

          <InputField
            label="New Interest Rate (% per year)"
            type="number"
            inputMode="decimal"
            step={0.05}
            value={quickProposedRate}
            onChange={(e) =>
              handleQuickRateChange(Number(e.target.value) || 0)
            }
          />

          {needsPropertyState && (
            <SelectField
              label="Property State (for Stamp Duty)"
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
          )}

          <SelectField
            label="Fee Estimate Level"
            value={costScenario}
            onChange={(e) =>
              setAutoChargeContext({
                costScenario: e.target.value as CostScenarioMode,
              })
            }
          >
            <option value="low_cost">Low-Cost (With Fee Waivers)</option>
            <option value="illustrative">Typical Negotiated Cost</option>
            <option value="published_ceiling">Maximum Published Caps</option>
          </SelectField>
        </CardBody>
      </Card>

      {/* STEP 3: Choose your goal */}
      <Card>
        <CardHeader
          title="Step 3 · What is your goal?"
          subtitle="Pick how you want your new loan structured"
        />
        <CardBody className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              id: 'maintain_tenure_reduce_emi' as RefinanceStrategy,
              title: 'Reduce my EMI',
              desc: 'Keep the same time left to repay and lower your monthly payment.',
            },
            {
              id: 'maintain_emi_reduce_tenure' as RefinanceStrategy,
              title: 'Become debt-free faster',
              desc: 'Keep paying your current EMI so you finish years earlier and save the most interest.',
            },
            {
              id: 'custom_emi' as RefinanceStrategy,
              title: 'Custom plan',
              desc: 'Choose your own monthly EMI, repayment period, or combine loans.',
            },
          ].map((goal) => {
            const active =
              goal.id === 'custom_emi'
                ? ![
                    'maintain_tenure_reduce_emi',
                    'maintain_emi_reduce_tenure',
                  ].includes(strategy)
                : strategy === goal.id;
            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => setStrategy(goal.id)}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[#14532D] bg-[#14532D]/[0.06] dark:border-[#22C55E]'
                    : 'border-[var(--border-color)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="text-sm font-semibold">{goal.title}</div>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  {goal.desc}
                </p>
              </button>
            );
          })}
        </CardBody>

        {![
          'maintain_tenure_reduce_emi',
          'maintain_emi_reduce_tenure',
        ].includes(strategy) && (
          <div className="px-5 pb-4 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-[var(--border-color)] pt-3">
            <SelectField
              label="Custom Strategy"
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as RefinanceStrategy)}
            >
              <option value="custom_emi">Set Target Monthly EMI</option>
              <option value="custom_tenure">Set Target Time Left (Months)</option>
              <option value="consolidate_all">Combine Selected into 1 Loan</option>
              <option value="redirect_household_emi">
                Redirect Freed EMI to Remaining Loans
              </option>
              <option value="internal_rate_reduction">
                Stay with Current Lender (Counteroffer)
              </option>
            </SelectField>
            {strategy === 'custom_emi' && (
              <InputField
                label="Target Monthly EMI (₹)"
                type="number"
                inputMode="numeric"
                value={customEmi}
                onChange={(e) => setCustomEmi(Number(e.target.value) || 0)}
              />
            )}
            {strategy === 'custom_tenure' && (
              <InputField
                label="Target Tenure (Months)"
                type="number"
                inputMode="numeric"
                value={customTenureMonths}
                onChange={(e) =>
                  setCustomTenureMonths(Number(e.target.value) || 12)
                }
              />
            )}
          </div>
        )}
      </Card>

      {/* STEP 4: Outcome */}
      {!result.hasSelection ? (
        <Card className="p-6 text-center text-sm text-[var(--text-secondary)]">
          Select at least one loan in Step 1 above to see your refinancing outcome.
        </Card>
      ) : (
        <>
          {/* Contextual Warnings right beside the result */}
          {result.hasNegativeAmortisation && (
            <Card className="p-4 border-[#DC2626] bg-red-50/60 dark:bg-red-950/30 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
              <div className="text-xs">
                <strong className="text-[#DC2626]">
                  Monthly payment is too low:
                </strong>{' '}
                Your monthly payment is too low to cover the interest. Your debt
                could increase instead of decrease.
              </div>
            </Card>
          )}

          {result.additionalCollateralExposure > 0 && (
            <Card className="p-4 border-amber-400 bg-amber-50/60 dark:bg-amber-950/30 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
              <div className="text-xs">
                <strong className="text-amber-900 dark:text-amber-300">
                  Property at risk warning:
                </strong>{' '}
                Your personal loan ({formatINRCompact(result.additionalCollateralExposure)})
                is currently unsecured. Switching it to a property-backed loan
                could put your property at risk if you cannot repay.
              </div>
            </Card>
          )}

          {isLowerEmiHigherCost && (
            <Card className="p-4 border-amber-400 bg-amber-50/60 dark:bg-amber-950/30 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
              <div className="text-xs">
                <strong className="text-amber-900 dark:text-amber-300">
                  Longer repayment warning:
                </strong>{' '}
                You will pay less every month, but you may remain in debt for
                longer and pay{' '}
                {formatINRCompact(Math.abs(result.netLifetimeSavings))} more
                interest overall.
              </div>
            </Card>
          )}

          {/* Plain-English Verdict */}
          <Card
            className={`p-5 ${
              result.netLifetimeSavings > 0
                ? 'border-[#16A34A]/40 bg-emerald-50/40 dark:bg-emerald-950/20'
                : 'border-[#DC2626]/40 bg-red-50/40 dark:bg-red-950/20'
            }`}
          >
            <div className="text-sm sm:text-base font-medium leading-relaxed">
              {result.netLifetimeSavings > 0 ? (
                <>
                  You could save approximately{' '}
                  <strong className="text-[#16A34A]">
                    {formatINR(Math.round(result.netLifetimeSavings))}
                  </strong>{' '}
                  over the remaining life of your loan, after accounting for{' '}
                  <strong>
                    {formatINR(Math.round(result.totalRefinancingExpenses))}
                  </strong>{' '}
                  in estimated switching expenses.
                  {result.monthsSaved > 0 &&
                    ` You would also become debt-free ${result.monthsSaved} months earlier.`}
                </>
              ) : (
                <>
                  Switching under these terms would cost{' '}
                  <strong className="text-[#DC2626]">
                    {formatINR(Math.round(Math.abs(result.netLifetimeSavings)))}{' '}
                    extra
                  </strong>{' '}
                  compared to staying with your current loan.
                </>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1.5">
              These figures assume that interest rates remain unchanged.
            </p>
          </Card>

          {/* Primary Outcome Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
            <KpiCard
              label="Estimated total savings"
              value={formatINRCompact(result.netLifetimeSavings)}
              subvalue={`Interest saved: ${formatINRCompact(result.grossInterestSavings)}`}
              trend={result.netLifetimeSavings >= 0 ? 'positive' : 'negative'}
            />
            <KpiCard
              label="Monthly EMI change"
              value={formatINR(result.proposedTotalEmi)}
              subvalue={
                result.monthlyEmiSavings >= 0
                  ? `Saves ${formatINR(result.monthlyEmiSavings)}/mo (from ${formatINR(result.existingTotalEmi)})`
                  : `+${formatINR(Math.abs(result.monthlyEmiSavings))}/mo vs current`
              }
              trend={
                result.monthlyEmiSavings > 0 && result.netLifetimeSavings >= 0
                  ? 'positive'
                  : 'neutral'
              }
            />
            <KpiCard
              label="Estimated cost of switching"
              value={formatINR(result.totalRefinancingExpenses)}
              subvalue={
                result.simplePaybackMonths !== null
                  ? `Recovers fees in ${result.simplePaybackMonths} mos`
                  : 'See breakdown below'
              }
            />
            <KpiCard
              label="Time saved"
              value={
                result.monthsSaved > 0
                  ? `${result.monthsSaved} months earlier`
                  : result.monthsSaved < 0
                  ? `${Math.abs(result.monthsSaved)} months longer`
                  : 'Same duration'
              }
              trend={result.monthsSaved > 0 ? 'positive' : 'neutral'}
            />
            <KpiCard
              label="New debt-free date"
              value={
                result.proposedDebtFreeDate
                  ? formatMonthYear(result.proposedDebtFreeDate)
                  : 'Incomplete'
              }
              subvalue={`Current date: ${formatMonthYear(result.existingDebtFreeDate)}`}
            />
            <KpiCard
              label="When switching pays off"
              value={
                result.economicBreakEvenMonths !== null
                  ? `${result.economicBreakEvenMonths} months`
                  : 'Does not break even'
              }
              subvalue="Break-even point after switching fees"
              helpText="The month when your cumulative savings exceed all switching costs in today's money."
            />
          </div>

          {/* Visual Before-and-After Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader
                title="How much interest could I save?"
                subtitle="Current loan vs proposed offer"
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
                    <Bar dataKey="existing" name="Current Loan" fill="#DC2626" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="proposed" name="New Offer" fill="#16A34A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="When does switching pay off?"
                subtitle="Cumulative net cash saved (crosses ₹0 after fees are recovered)"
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

          {/* Expandable Hidden Charges Breakdown */}
          <Card>
            <CardBody className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Estimated cost of switching (auto-calculated from lender &amp; state registry)
                  </div>
                  <div className="text-lg font-semibold tabular-nums mt-0.5">
                    {formatINR(result.totalRefinancingExpenses)}{' '}
                    <span className="text-xs font-normal text-[var(--text-secondary)]">
                      (
                      {result.existingTotalPrincipal > 0
                        ? formatPercent(
                            (result.totalRefinancingExpenses /
                              result.existingTotalPrincipal) *
                              100
                          )
                        : '0.00%'}{' '}
                      of loan)
                    </span>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setChargesExpanded(!chargesExpanded)}
                >
                  {chargesExpanded ? (
                    <>
                      Hide Charges Breakdown <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      View Charges Breakdown ({feesBreakdown.items.length}){' '}
                      <ChevronDown className="w-3.5 h-3.5" />
                    </>
                  )}
                </Button>
              </div>

              {chargesExpanded && (
                <div className="pt-3 border-t border-[var(--border-color)] grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-8 overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                        <tr>
                          <th className="px-3 py-2">Charge</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2 text-right">Total (incl. GST)</th>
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
                              <Badge variant="neutral">
                                {(item.charge.verificationStatus || 'estimated').replace(
                                  '_',
                                  ' '
                                )}
                              </Badge>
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
                                  className="inline-flex items-center gap-1 text-[#14532D] dark:text-[#22C55E] hover:underline"
                                >
                                  Source <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="lg:col-span-4 h-52">
                    <div className="text-xs font-semibold mb-1">
                      Where switching fees go
                    </div>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          {
                            name: 'New Lender',
                            amount: Math.round(feesBreakdown.byPayerGroup.lenderFees),
                          },
                          {
                            name: 'Government',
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
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis
                          tickFormatter={(v) => formatINRCompact(v)}
                          tick={{ fontSize: 10 }}
                          width={52}
                        />
                        <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                        <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                          <Cell fill="#14532D" />
                          <Cell fill="#334155" />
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

          {/* Advanced Details (Collapsed by default in Simple Mode) */}
          <Card>
            <CardHeader
              title="Advanced Analysis & Fine-Tuning"
              subtitle="Per-loan offers, NPV discount rate, fee financing, and rate-vs-tenure heatmap"
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAdvancedExpanded(!advancedExpanded)}
                >
                  {advancedExpanded ? 'Collapse' : 'Expand Advanced'}
                </Button>
              }
            />
            {advancedExpanded && (
              <CardBody className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <SelectField
                    label="How to pay switching fees"
                    value={feeMode}
                    onChange={(e) =>
                      setFeeMode(
                        e.target.value as 'upfront' | 'financed' | 'mixed'
                      )
                    }
                  >
                    <option value="upfront">Pay Upfront (Lowest Cost)</option>
                    <option value="financed">Add Fees to New Loan</option>
                    <option value="mixed">Per-Charge Setting</option>
                  </SelectField>
                  <InputField
                    label="Discount Rate for Today's Value (NPV %)"
                    type="number"
                    step={0.25}
                    value={discountRate}
                    onChange={(e) =>
                      setDiscountRate(Number(e.target.value) || 0)
                    }
                  />
                  <div className="flex items-end">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveModule('charges')}
                    >
                      Edit Individual Charges
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader
                      title="Cumulative Interest Over Time"
                      action={
                        <ChartGranularityToggle
                          value={chartGranularity}
                          onChange={setChartGranularity}
                        />
                      }
                    />
                    <CardBody className="h-60">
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
                          <Area
                            type="monotone"
                            dataKey="exInterest"
                            name="Current Loan"
                            stroke="#DC2626"
                            fill="#DC2626"
                            fillOpacity={0.1}
                          />
                          <Area
                            type="monotone"
                            dataKey="prInterest"
                            name="New Offer"
                            stroke="#16A34A"
                            fill="#16A34A"
                            fillOpacity={0.15}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </CardBody>
                  </Card>

                  <Card>
                    <CardHeader title="Rate vs Tenure Savings Heatmap" />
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
                              {row.cells.map((c) => (
                                <td key={c.tenure} className="p-1">
                                  <div
                                    className={`rounded-lg py-1.5 px-1 font-medium ${
                                      c.netSav >= 0
                                        ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        : 'bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                                    }`}
                                  >
                                    {formatINRCompact(c.netSav)}
                                  </div>
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </CardBody>
                  </Card>
                </div>
              </CardBody>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
