'use client';

import React, { useMemo, useState } from 'react';
import { OnboardingWizard } from './OnboardingWizard';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import {
  TrendingDown,
  Wallet,
  Calendar,
  Percent,
  ArrowUpRight,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { useLoanStore } from '@/store/useLoanStore';
import {
  calculateLTV,
  formatINR,
  formatINRCompact,
  formatMonthYear,
  formatPercent,
  formatTenure,
  generatePortfolioInsights,
  simulatePrepayment,
  simulateRefinancing,
  summarizeYearlySchedule,
} from '@/lib/finance';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ChartGranularityToggle,
  KpiCard,
  PageHeader,
} from '@/components/ui/primitives';

const CHART_COLORS = ['#175873', '#3DA59C', '#D97706', '#6366F1', '#EC4899'];

export function DashboardModule() {
  const {
    loans,
    selectedLoanIds,
    offers,
    charges,
    strategy,
    discountRate,
    feeMode,
    propertyLtv,
    chartGranularity,
    setChartGranularity,
    setActiveModule,
    addLoan,
    loadDemoProfile,
  } = useLoanStore();

  const [showOnboarding, setShowOnboarding] = useState(false);

  const activeLoans = useMemo(() => loans.filter((l) => !l.isArchived), [loans]);

  const metrics = useMemo(() => {
    const totalOriginal = activeLoans.reduce((s, l) => s + l.originalAmount, 0);
    const totalOutstanding = activeLoans.reduce(
      (s, l) => s + l.outstandingPrincipal,
      0
    );
    const totalEmi = activeLoans.reduce((s, l) => s + l.currentEmi, 0);
    const weightedRate =
      totalOutstanding > 0
        ? activeLoans.reduce(
            (s, l) => s + l.outstandingPrincipal * l.currentRate,
            0
          ) / totalOutstanding
        : 0;

    const principalRepaid = Math.max(0, totalOriginal - totalOutstanding);
    // Estimate interest already paid from EMIs paid * EMI - principalRepaid
    const estimatedTotalPaidSoFar = activeLoans.reduce(
      (s, l) => s + l.emisPaid * l.currentEmi,
      0
    );
    const interestAlreadyPaid = Math.max(0, estimatedTotalPaidSoFar - principalRepaid);

    const refiResult = simulateRefinancing({
      loans: activeLoans,
      selectedLoanIds:
        selectedLoanIds.length > 0
          ? selectedLoanIds
          : activeLoans.map((l) => l.id),
      offers,
      charges,
      strategy,
      discountRate,
      feeMode,
    });

    const sameEmiRefi = simulateRefinancing({
      loans: activeLoans,
      selectedLoanIds: activeLoans.map((l) => l.id),
      offers,
      charges,
      strategy: 'maintain_emi_reduce_tenure',
      discountRate,
      feeMode,
    });

    // Potential prepayment savings with ₹5,000/mo extra on highest-rate loan
    const highestLoan = [...activeLoans].sort(
      (a, b) => b.currentRate - a.currentRate
    )[0];
    const prepayPreview = highestLoan
      ? simulatePrepayment(highestLoan, {
          mode: 'reduce_tenure',
          lumpSumAmount: 0,
          lumpSumMonth: 1,
          monthlyExtra: 5000,
          quarterlyExtra: 0,
          annualExtra: 0,
          annualStepUpPercent: 0,
          salaryIncrementPercent: 0,
          irregularPrepayments: [],
          penaltyPercent: 0,
        })
      : null;

    const ltvResult = calculateLTV(propertyLtv);

    const insights = generatePortfolioInsights({
      loans: activeLoans,
      netRefinanceSavings: refiResult.netLifetimeSavings,
      paybackMonths: refiResult.simplePaybackMonths,
      monthsSavedWithSameEmi: sameEmiRefi.monthsSaved,
      ltvExceedsLimit: ltvResult.exceedsMaxLtv,
      proposedLtv: ltvResult.proposedLtvPercent,
      maxLtv: propertyLtv.maxLtvPercent,
    });

    return {
      totalOriginal,
      totalOutstanding,
      totalEmi,
      weightedRate,
      principalRepaid,
      interestAlreadyPaid,
      refiResult,
      prepaySavings: prepayPreview?.netSavings || 0,
      insights,
    };
  }, [
    activeLoans,
    selectedLoanIds,
    offers,
    charges,
    strategy,
    discountRate,
    feeMode,
    propertyLtv,
  ]);

  const { refiResult } = metrics;

  const principalVsInterestData = [
    { name: 'Outstanding Principal', value: Math.round(metrics.totalOutstanding) },
    { name: 'Future Interest', value: Math.round(refiResult.existingFutureInterest) },
  ];

  const debtByTypeData = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of activeLoans) {
      const label = l.category.toUpperCase();
      map.set(label, (map.get(label) || 0) + l.outstandingPrincipal);
    }
    return Array.from(map.entries()).map(([name, value]) => ({
      name,
      value: Math.round(value),
    }));
  }, [activeLoans]);

  const emiDistributionData = useMemo(
    () =>
      activeLoans.map((l) => ({
        name: l.name,
        value: Math.round(l.currentEmi),
      })),
    [activeLoans]
  );

  const refinanceWaterfallData = useMemo(
    () => [
      {
        name: 'Existing Interest',
        amount: Math.round(refiResult.existingFutureInterest),
        fill: '#DC2626',
      },
      {
        name: 'New Interest',
        amount: Math.round(refiResult.proposedFutureInterest),
        fill: '#175873',
      },
      {
        name: 'Transfer Fees',
        amount: Math.round(refiResult.totalRefinancingExpenses),
        fill: '#D97706',
      },
      {
        name: 'Net Savings',
        amount: Math.round(Math.max(0, refiResult.netLifetimeSavings)),
        fill: '#16A34A',
      },
    ],
    [refiResult]
  );

  const balanceTrajectoryData = useMemo(() => {
    if (chartGranularity === 'yearly') {
      const exYearly = summarizeYearlySchedule(refiResult.existingSchedule);
      const prYearly = summarizeYearlySchedule(refiResult.proposedSchedule);
      const prMap = new Map(prYearly.map((y) => [y.financialYear, y.closingBalance]));
      const allFys = Array.from(
        new Set([
          ...exYearly.map((y) => y.financialYear),
          ...prYearly.map((y) => y.financialYear),
        ])
      );
      const exMap = new Map(exYearly.map((y) => [y.financialYear, y.closingBalance]));
      return allFys.map((fy) => ({
        label: fy.replace('FY ', ''),
        existing: Math.round(exMap.get(fy) ?? 0),
        proposed: Math.round(prMap.get(fy) ?? 0),
      }));
    }

    const maxLen = Math.max(
      refiResult.existingSchedule.length,
      refiResult.proposedSchedule.length
    );
    const points = [];
    for (let i = 0; i < maxLen; i++) {
      const ex = refiResult.existingSchedule[i];
      const pr = refiResult.proposedSchedule[i];
      points.push({
        label: ex?.date || pr?.date || `M${i + 1}`,
        existing: ex ? Math.round(ex.closingBalance) : 0,
        proposed: pr ? Math.round(pr.closingBalance) : 0,
      });
    }
    return points;
  }, [refiResult, chartGranularity]);

  const principalInterestBreakdownData = useMemo(() => {
    if (chartGranularity === 'monthly') {
      return refiResult.existingSchedule.map((r) => ({
        label: r.date || `M${r.installmentNumber}`,
        principal: Math.round(r.principalComponent),
        interest: Math.round(r.interestComponent),
      }));
    }
    const yearly = summarizeYearlySchedule(refiResult.existingSchedule);
    return yearly.map((y) => ({
      label: y.financialYear.replace('FY ', ''),
      principal: Math.round(y.totalPrincipal),
      interest: Math.round(y.totalInterest),
    }));
  }, [refiResult.existingSchedule, chartGranularity]);

  if (activeLoans.length === 0) {
    if (showOnboarding) {
      return (
        <div className="py-4">
          <OnboardingWizard
            onComplete={(loan) => {
              addLoan(loan);
              setShowOnboarding(false);
            }}
            onCancel={() => setShowOnboarding(false)}
          />
        </div>
      );
    }

    return (
      <div className="max-w-3xl mx-auto py-8 sm:py-14 space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#14532D] text-white font-bold text-lg shadow-xs">
            LI
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Understand your loans. Pay less interest. Become debt-free sooner.
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl mx-auto">
            Add your existing loans and discover how much you could save by switching
            lenders or changing your repayment plan.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            onClick={() => setShowOnboarding(true)}
            className="p-5 rounded-2xl border-2 border-[#14532D] bg-[#14532D]/[0.04] hover:bg-[#14532D]/[0.08] text-left transition-colors cursor-pointer flex flex-col justify-between gap-3"
          >
            <div>
              <div className="text-sm font-semibold text-[#14532D] dark:text-[#22C55E]">
                1. Add my existing loans
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Upload a bank statement PDF or enter your loan balance and rate in 30
                seconds.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#14532D] dark:text-[#22C55E]">
              Get started →
            </span>
          </button>

          <button
            onClick={() => setActiveModule('calculator')}
            className="p-5 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[#14532D] text-left transition-colors cursor-pointer flex flex-col justify-between gap-3"
          >
            <div>
              <div className="text-sm font-semibold">2. Calculate a new loan</div>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Check monthly EMI, total interest, and eligibility before applying.
              </p>
            </div>
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Open calculator →
            </span>
          </button>

          <button
            onClick={loadDemoProfile}
            className="p-5 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[#14532D] text-left transition-colors cursor-pointer flex flex-col justify-between gap-3"
          >
            <div>
              <div className="text-sm font-semibold">3. Explore with sample data</div>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Try the dashboard with a pre-built Indian borrower portfolio (2 home
                loans + 1 personal loan).
              </p>
            </div>
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Load sample →
            </span>
          </button>
        </div>

        <p className="text-center text-[11px] text-[var(--text-secondary)]">
          100% private: all calculations and PDF parsing happen on your device. No
          sign-up required.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Overview Dashboard"
        description="Real-time debt intelligence across your active loans, refinancing offers, and repayment horizon."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveModule('loans')}
            >
              Manage Loans ({activeLoans.length})
            </Button>
            <Button size="sm" onClick={() => setActiveModule('refinancing')}>
              Open Refinancing Studio
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </>
        }
      />

      {/* Simple 3-Step Quick Guide */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          onClick={() => setActiveModule('loans')}
          className="text-left p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[#175873] transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-[#175873] dark:text-[#3DA59C]">
            Step 1 · Add Loans or Upload PDF
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-0.5">
            Import your bank statement PDF or edit your existing loan balances.
          </div>
        </button>
        <button
          onClick={() => setActiveModule('refinancing')}
          className="text-left p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[#175873] transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-[#175873] dark:text-[#3DA59C]">
            Step 2 · Compare Refinance Profit
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-0.5">
            Auto-calculates lender & state charges to show your true net savings.
          </div>
        </button>
        <button
          onClick={() => setActiveModule('prepayment')}
          className="text-left p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[#175873] transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-[#175873] dark:text-[#3DA59C]">
            Step 3 · Close Debt Faster
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-0.5">
            Test extra monthly prepayments, lump sums, or export PDF/Excel reports.
          </div>
        </button>
      </div>

      {/* Plain-English Bottom Line Summary */}
      <Card className="p-4 border-[#175873]/30 bg-[#175873]/[0.04]">
        <div className="text-xs sm:text-sm leading-relaxed">
          <span className="font-semibold text-[#175873] dark:text-[#3DA59C]">
            Your Debt Snapshot:{' '}
          </span>
          You owe{' '}
          <strong>{formatINRCompact(metrics.totalOutstanding)}</strong> across{' '}
          <strong>{activeLoans.length} active loan{activeLoans.length === 1 ? '' : 's'}</strong>{' '}
          with a combined monthly EMI of{' '}
          <strong>{formatINR(metrics.totalEmi)}</strong>.{' '}
          {refiResult.netLifetimeSavings > 0 ? (
            <>
              Switching to your proposed offer could save{' '}
              <strong className="text-[#16A34A]">
                {formatINRCompact(refiResult.netLifetimeSavings)} net
              </strong>{' '}
              after transfer fees.
            </>
          ) : (
            <>
              Under current refinancing assumptions, keeping your existing loans or
              prepaying directly is cheaper.
            </>
          )}
        </div>
      </Card>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setActiveModule('refinancing')}>
          Reduce my monthly EMI
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setActiveModule('repay_faster')}>
          Close my loans faster
        </Button>
        <Button size="sm" variant="outline" onClick={() => setActiveModule('refinancing')}>
          Compare a new lender offer
        </Button>
        <Button size="sm" variant="outline" onClick={() => setActiveModule('prepayment')}>
          Make an extra payment
        </Button>
        <Button size="sm" variant="outline" onClick={() => setActiveModule('loans')}>
          Add another loan
        </Button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          label="Total amount you owe"
          value={formatINRCompact(metrics.totalOutstanding)}
          subvalue={`Original: ${formatINRCompact(metrics.totalOriginal)} · Repaid: ${formatINRCompact(metrics.principalRepaid)}`}
          helpText="The exact loan principal you still owe today before future interest."
          icon={<Wallet className="w-4 h-4" />}
        />
        <KpiCard
          label="Monthly EMI"
          value={formatINR(metrics.totalEmi)}
          subvalue={`Avg Rate: ${formatPercent(metrics.weightedRate)}`}
          helpText="Total monthly instalments you currently pay across all active loans."
          icon={<Percent className="w-4 h-4" />}
        />
        <KpiCard
          label="Interest still to be paid"
          value={formatINRCompact(refiResult.existingFutureInterest)}
          subvalue={`Total Future Repayment: ${formatINRCompact(refiResult.existingTotalOutflow)}`}
          helpText="Total extra interest you will pay if you continue your loans with no changes."
          trend="negative"
          icon={<TrendingDown className="w-4 h-4" />}
        />
        <KpiCard
          label="Expected debt-free date"
          value={formatMonthYear(refiResult.existingDebtFreeDate)}
          subvalue={
            refiResult.netLifetimeSavings > 0
              ? `Switch & save up to ${formatINRCompact(refiResult.netLifetimeSavings)}`
              : `Prepay +₹5k/mo saves ${formatINRCompact(metrics.prepaySavings)}`
          }
          helpText="When your last EMI finishes if you stay on your current schedule."
          trend="positive"
          icon={<Calendar className="w-4 h-4" />}
        />
      </div>

      {/* Secondary Metrics Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="px-4 py-3">
          <div className="text-[11px] text-[var(--text-secondary)]">
            Est. Interest Already Paid
          </div>
          <div className="text-sm font-semibold tabular-nums mt-0.5">
            {formatINRCompact(metrics.interestAlreadyPaid)}{' '}
            <span className="text-[10px] font-normal text-[var(--text-secondary)]">
              (est.)
            </span>
          </div>
        </Card>
        <Card className="px-4 py-3">
          <div className="text-[11px] text-[var(--text-secondary)]">
            Current Debt-Free Date
          </div>
          <div className="text-sm font-semibold tabular-nums mt-0.5 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#175873]" />
            {formatMonthYear(refiResult.existingDebtFreeDate)}
          </div>
        </Card>
        <Card className="px-4 py-3">
          <div className="text-[11px] text-[var(--text-secondary)]">
            Prepay Savings (+₹5k/mo)
          </div>
          <div className="text-sm font-semibold tabular-nums text-[#16A34A] mt-0.5">
            {formatINRCompact(metrics.prepaySavings)}
          </div>
        </Card>
        <Card className="px-4 py-3">
          <div className="text-[11px] text-[var(--text-secondary)]">
            Refinance Fee Recovery
          </div>
          <div className="text-sm font-semibold tabular-nums mt-0.5">
            {refiResult.simplePaybackMonths !== null
              ? `${refiResult.simplePaybackMonths} months`
              : 'N/A'}
          </div>
        </Card>
      </div>

      {/* Smart Rule-Based Insights */}
      {metrics.insights.length > 0 && (
        <Card>
          <CardHeader
            title="Rule-Based Debt Intelligence"
            subtitle="Computed directly from your active loan terms and refinancing assumptions"
          />
          <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {metrics.insights.map((ins) => {
              const Icon =
                ins.severity === 'positive'
                  ? CheckCircle2
                  : ins.severity === 'negative' || ins.severity === 'warning'
                  ? AlertCircle
                  : Info;
              const badgeVar =
                ins.severity === 'positive'
                  ? 'positive'
                  : ins.severity === 'negative'
                  ? 'negative'
                  : ins.severity === 'warning'
                  ? 'warning'
                  : 'primary';
              return (
                <div
                  key={ins.id}
                  className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)]/60 flex items-start gap-3"
                >
                  <Icon className="w-4 h-4 mt-0.5 shrink-0 text-[#175873] dark:text-[#3DA59C]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{ins.title}</span>
                      {ins.metric && <Badge variant={badgeVar}>{ins.metric}</Badge>}
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                      {ins.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </CardBody>
        </Card>
      )}

      {/* Bento Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader
            title="How quickly will my debt reduce?"
            subtitle={`Full timeline (${
              chartGranularity === 'yearly' ? 'Yearly' : 'Monthly'
            }): Current path vs switching lenders`}
            action={
              <ChartGranularityToggle
                value={chartGranularity}
                onChange={setChartGranularity}
              />
            }
          />
          <CardBody className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={balanceTrajectoryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(v)}
                  tick={{ fontSize: 11 }}
                  width={70}
                />
                <RechartsTooltip
                  formatter={(v) => formatINR(Number(v ?? 0))}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-color)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="existing"
                  name="Existing Path"
                  stroke="#DC2626"
                  fill="#DC2626"
                  fillOpacity={0.12}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="proposed"
                  name="Proposed Refinance"
                  stroke="#3DA59C"
                  fill="#3DA59C"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="What is my principal vs interest split?"
            subtitle="Remaining principal vs future interest"
          />
          <CardBody className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={principalVsInterestData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                >
                  {principalVsInterestData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>

      {/* Bento Charts Row 3: Visual EMI Split & Refinance Cost Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader
            title="Where does my EMI go?"
            subtitle="Share of your monthly EMI across each active loan"
          />
          <CardBody className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={emiDistributionData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {emiDistributionData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="How much interest could I save?"
            subtitle="Visual breakdown of your refinancing profit after transfer fees"
          />
          <CardBody className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={refinanceWaterfallData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(v)}
                  tick={{ fontSize: 11 }}
                  width={68}
                />
                <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                  {refinanceWaterfallData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>

      {/* Bento Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader
            title={
              chartGranularity === 'yearly'
                ? 'Annual Principal & Interest (Full Tenure)'
                : 'Monthly Principal & Interest (Full Tenure)'
            }
            subtitle={
              chartGranularity === 'yearly'
                ? 'Complete amortisation composition by Indian financial year'
                : 'Complete monthly amortisation composition to completion'
            }
            action={
              <ChartGranularityToggle
                value={chartGranularity}
                onChange={setChartGranularity}
              />
            }
          />
          <CardBody className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={principalInterestBreakdownData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={20} />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(v)}
                  tick={{ fontSize: 11 }}
                  width={68}
                />
                <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="principal" name="Principal" stackId="a" fill="#175873" />
                <Bar
                  dataKey="interest"
                  name="Interest"
                  stackId="a"
                  fill="#3DA59C"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Loan Repayment Progress & Mix"
            subtitle="Principal repaid vs remaining per active facility"
          />
          <CardBody className="space-y-4">
            {activeLoans.map((l) => {
              const repaid = Math.max(0, l.originalAmount - l.outstandingPrincipal);
              const pct =
                l.originalAmount > 0 ? Math.min(100, (repaid / l.originalAmount) * 100) : 0;
              return (
                <div key={l.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium truncate">
                      {l.name}{' '}
                      <span className="text-[var(--text-secondary)] font-normal">
                        ({l.lender} · {l.currentRate}%)
                      </span>
                    </span>
                    <span className="tabular-nums font-medium">
                      {formatINRCompact(l.outstandingPrincipal)} left
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full bg-[#3DA59C] rounded-full transition-all"
                      style={{ width: `${Math.max(2, pct)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-[var(--text-secondary)] tabular-nums">
                    <span>{pct.toFixed(1)}% repaid</span>
                    <span>
                      EMI {formatINR(l.currentEmi)} · {formatTenure(l.remainingTenureMonths)} left
                    </span>
                  </div>
                </div>
              );
            })}

            {debtByTypeData.length > 0 && (
              <div className="pt-2 border-t border-[var(--border-color)] flex flex-wrap gap-2">
                {debtByTypeData.map((d) => (
                  <Badge key={d.name} variant="neutral">
                    {d.name}: {formatINRCompact(d.value)}
                  </Badge>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
