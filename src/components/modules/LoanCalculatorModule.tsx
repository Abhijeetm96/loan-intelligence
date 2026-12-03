'use client';

import React, { useMemo, useState } from 'react';
import {
  calculateAPR,
  calculateEMI,
  calculateEligiblePrincipal,
  calculateImpliedRate,
  calculateRequiredTenure,
  formatINR,
  formatINRCompact,
  formatMonthYear,
  formatPercent,
  formatTenure,
  generateAmortisationSchedule,
  summarizeYearlySchedule,
  type InterestMethod,
  type LoanCategory,
} from '@/lib/finance';
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  InputField,
  KpiCard,
  PageHeader,
  SelectField,
} from '@/components/ui/primitives';

type SolveTarget = 'emi' | 'principal' | 'tenure' | 'rate';

export function LoanCalculatorModule() {
  const [category, setCategory] = useState<LoanCategory>('home');
  const [solveTarget, setSolveTarget] = useState<SolveTarget>('emi');
  const [method, setMethod] = useState<InterestMethod>('reducing');

  const [principal, setPrincipal] = useState(5_000_000);
  const [annualRate, setAnnualRate] = useState(8.5);
  const [tenureMonths, setTenureMonths] = useState(240);
  const [targetEmi, setTargetEmi] = useState(43_391);

  const [commencementDate, setCommencementDate] = useState('2026-01-01');
  const [moratoriumMonths, setMoratoriumMonths] = useState(0);
  const [processingFeePct, setProcessingFeePct] = useState(0.5);
  const [gstPct, setGstPct] = useState(18);
  const [insuranceAmt, setInsuranceAmt] = useState(0);
  const [otherUpfront, setOtherUpfront] = useState(5000);

  const result = useMemo(() => {
    let effPrincipal = principal;
    let effRate = annualRate;
    let effTenure = tenureMonths;
    let effEmi = targetEmi;
    let negAmort = false;

    if (solveTarget === 'emi') {
      effEmi = calculateEMI(effPrincipal, effRate, effTenure, method);
    } else if (solveTarget === 'principal') {
      effPrincipal = calculateEligiblePrincipal(effEmi, effRate, effTenure, method);
    } else if (solveTarget === 'tenure') {
      const req = calculateRequiredTenure(effPrincipal, effRate, effEmi, method);
      negAmort = req.negativeAmortisation;
      effTenure = req.months ?? 0;
    } else if (solveTarget === 'rate') {
      const implied = calculateImpliedRate(effPrincipal, effEmi, effTenure, method);
      effRate = implied ?? 0;
    }

    const schedule =
      effPrincipal > 0 && effTenure > 0
        ? generateAmortisationSchedule({
            principal: effPrincipal,
            annualRate: effRate,
            tenureMonths: effTenure,
            startDate: commencementDate,
            method,
            moratoriumMonths,
          })
        : [];

    const totalInterest = schedule.reduce((s, r) => s + r.interestComponent, 0);
    const procFee = (effPrincipal * processingFeePct) / 100;
    const gstOnProc = (procFee * gstPct) / 100;
    const totalUpfront = procFee + gstOnProc + insuranceAmt + otherUpfront;
    const netDisbursement = Math.max(0, effPrincipal - totalUpfront);
    const totalRepayment = effPrincipal + totalInterest + totalUpfront;

    const apr = calculateAPR(
      netDisbursement,
      schedule.map((r) => r.scheduledEmi)
    );

    const yearly = summarizeYearlySchedule(schedule);

    return {
      effPrincipal,
      effRate,
      effTenure,
      effEmi,
      negAmort,
      totalInterest,
      totalUpfront,
      totalRepayment,
      apr,
      firstEmiDate: schedule[0]?.date || '',
      finalEmiDate: schedule[schedule.length - 1]?.date || '',
      yearly,
    };
  }, [
    solveTarget,
    principal,
    annualRate,
    tenureMonths,
    targetEmi,
    method,
    commencementDate,
    moratoriumMonths,
    processingFeePct,
    gstPct,
    insuranceAmt,
    otherUpfront,
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Universal Loan Calculator"
        description="Solve for EMI, eligible principal, required tenure, or implied interest rate with APR and upfront fee impact."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="primary">
              {method === 'reducing' ? 'Monthly Reducing Balance' : 'Flat Interest Rate'}
            </Badge>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Inputs */}
        <Card className="lg:col-span-5">
          <CardHeader title="Loan Parameters" subtitle="Adjust sliders or enter exact figures" />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Loan Category"
                value={category}
                onChange={(e) => setCategory(e.target.value as LoanCategory)}
              >
                <option value="home">Home Loan</option>
                <option value="personal">Personal Loan</option>
                <option value="car">Car Loan</option>
                <option value="education">Education Loan</option>
                <option value="business">Business Loan</option>
                <option value="lap">Loan Against Property</option>
                <option value="gold">Gold Loan</option>
                <option value="topup">Home Loan Top-Up</option>
                <option value="other">Other Custom Loan</option>
              </SelectField>

              <SelectField
                label="Calculation Mode (Solve For)"
                value={solveTarget}
                onChange={(e) => setSolveTarget(e.target.value as SolveTarget)}
              >
                <option value="emi">Monthly EMI</option>
                <option value="principal">Eligible Principal</option>
                <option value="tenure">Required Tenure</option>
                <option value="rate">Implied Interest Rate</option>
              </SelectField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Interest Method"
                value={method}
                onChange={(e) => setMethod(e.target.value as InterestMethod)}
              >
                <option value="reducing">Reducing Balance</option>
                <option value="flat">Flat Rate</option>
              </SelectField>
              <InputField
                label="Commencement Date"
                type="date"
                value={commencementDate}
                onChange={(e) => setCommencementDate(e.target.value)}
              />
            </div>

            {solveTarget !== 'principal' && (
              <div className="space-y-1.5">
                <InputField
                  label="Loan Amount (₹)"
                  type="number"
                  min={0}
                  step={50000}
                  value={principal}
                  onChange={(e) => setPrincipal(Number(e.target.value) || 0)}
                  hint={formatINRCompact(principal)}
                />
                <input
                  type="range"
                  min={100000}
                  max={30000000}
                  step={50000}
                  value={Math.min(30000000, principal)}
                  onChange={(e) => setPrincipal(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            )}

            {solveTarget !== 'rate' && (
              <div className="space-y-1.5">
                <InputField
                  label="Annual Interest Rate (%)"
                  type="number"
                  min={0}
                  max={40}
                  step={0.05}
                  value={annualRate}
                  onChange={(e) => setAnnualRate(Number(e.target.value) || 0)}
                  suffix="% p.a."
                />
                <input
                  type="range"
                  min={1}
                  max={24}
                  step={0.05}
                  value={Math.min(24, annualRate)}
                  onChange={(e) => setAnnualRate(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            )}

            {solveTarget !== 'tenure' && (
              <div className="space-y-1.5">
                <InputField
                  label="Tenure (Months)"
                  type="number"
                  min={1}
                  max={480}
                  value={tenureMonths}
                  onChange={(e) => setTenureMonths(Number(e.target.value) || 1)}
                  hint={formatTenure(tenureMonths)}
                />
                <input
                  type="range"
                  min={6}
                  max={360}
                  step={6}
                  value={Math.min(360, tenureMonths)}
                  onChange={(e) => setTenureMonths(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            )}

            {solveTarget !== 'emi' && (
              <InputField
                label="Target Monthly EMI (₹)"
                type="number"
                min={100}
                step={500}
                value={targetEmi}
                onChange={(e) => setTargetEmi(Number(e.target.value) || 0)}
              />
            )}

            <div className="pt-3 border-t border-[var(--border-color)]">
              <div className="text-xs font-semibold mb-2">
                Upfront Fees & Moratorium
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Processing Fee (%)"
                  type="number"
                  step={0.05}
                  min={0}
                  value={processingFeePct}
                  onChange={(e) => setProcessingFeePct(Number(e.target.value) || 0)}
                />
                <InputField
                  label="GST on Fee (%)"
                  type="number"
                  min={0}
                  value={gstPct}
                  onChange={(e) => setGstPct(Number(e.target.value) || 0)}
                />
                <InputField
                  label="Insurance (₹)"
                  type="number"
                  min={0}
                  value={insuranceAmt}
                  onChange={(e) => setInsuranceAmt(Number(e.target.value) || 0)}
                />
                <InputField
                  label="Other Upfront (₹)"
                  type="number"
                  min={0}
                  value={otherUpfront}
                  onChange={(e) => setOtherUpfront(Number(e.target.value) || 0)}
                />
                <InputField
                  label="Moratorium (Months)"
                  type="number"
                  min={0}
                  max={36}
                  value={moratoriumMonths}
                  onChange={(e) => setMoratoriumMonths(Number(e.target.value) || 0)}
                />
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Right Outputs */}
        <div className="lg:col-span-7 space-y-4">
          {result.negAmort && (
            <Card className="p-4 border-[#DC2626] bg-red-50/50 dark:bg-red-950/30">
              <div className="text-xs font-semibold text-[#DC2626]">
                Negative Amortisation Warning
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Your target EMI is lower than the first month&apos;s interest. Increase EMI to repay this loan.
              </p>
            </Card>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <KpiCard
              label={
                solveTarget === 'emi'
                  ? 'Calculated Monthly EMI'
                  : solveTarget === 'principal'
                  ? 'Eligible Loan Principal'
                  : solveTarget === 'tenure'
                  ? 'Required Tenure'
                  : 'Implied Annual Rate'
              }
              value={
                solveTarget === 'emi'
                  ? formatINR(result.effEmi)
                  : solveTarget === 'principal'
                  ? formatINRCompact(result.effPrincipal)
                  : solveTarget === 'tenure'
                  ? formatTenure(result.effTenure)
                  : formatPercent(result.effRate)
              }
              subvalue={`EMI: ${formatINR(result.effEmi)} · Rate: ${formatPercent(result.effRate)}`}
              trend="neutral"
            />
            <KpiCard
              label="Total Interest Payable"
              value={formatINRCompact(result.totalInterest)}
              subvalue={`APR (incl. upfront fees): ${
                result.apr !== null ? formatPercent(result.apr) : 'N/A'
              }`}
              trend="negative"
            />
            <KpiCard
              label="Effective Total Cost"
              value={formatINRCompact(result.totalRepayment)}
              subvalue={`Upfront fees + GST: ${formatINR(result.totalUpfront)}`}
            />
            <KpiCard
              label="Repayment Timeline"
              value={
                result.finalEmiDate
                  ? `${formatMonthYear(result.firstEmiDate)} → ${formatMonthYear(result.finalEmiDate)}`
                  : '—'
              }
              subvalue={`Duration: ${formatTenure(result.effTenure)} (${result.effTenure} EMIs)`}
            />
          </div>

          <Card>
            <CardHeader
              title="Yearly Repayment Summary"
              subtitle="Grouped by Indian Financial Year (April – March)"
            />
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] sticky top-0">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">FY</th>
                    <th className="px-4 py-2.5 font-medium text-right">Opening</th>
                    <th className="px-4 py-2.5 font-medium text-right">Principal</th>
                    <th className="px-4 py-2.5 font-medium text-right">Interest</th>
                    <th className="px-4 py-2.5 font-medium text-right">Closing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)] tabular-nums">
                  {result.yearly.map((y) => (
                    <tr key={y.financialYear} className="hover:bg-[var(--bg-subtle)]/50">
                      <td className="px-4 py-2 font-medium">{y.financialYear}</td>
                      <td className="px-4 py-2 text-right">{formatINR(y.openingBalance)}</td>
                      <td className="px-4 py-2 text-right text-[#16A34A]">
                        {formatINR(y.totalPrincipal)}
                      </td>
                      <td className="px-4 py-2 text-right text-[#D97706]">
                        {formatINR(y.totalInterest)}
                      </td>
                      <td className="px-4 py-2 text-right font-medium">
                        {formatINR(y.closingBalance)}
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
