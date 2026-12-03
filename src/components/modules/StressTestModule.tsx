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
  Cell,
} from 'recharts';
import { AlertTriangle } from 'lucide-react';
import { useLoanStore } from '@/store/useLoanStore';
import {
  formatINR,
  formatINRCompact,
  formatPercent,
  formatTenure,
  simulateRateStress,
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

export function StressTestModule() {
  const { loans } = useLoanStore();
  const activeLoans = useMemo(() => loans.filter((l) => !l.isArchived), [loans]);

  const [rateDelta, setRateDelta] = useState(1.5);
  const [delayMonths, setDelayMonths] = useState(0);
  const [impactMode, setImpactMode] = useState<'emi' | 'tenure' | 'both'>('emi');

  const results = useMemo(
    () =>
      simulateRateStress(activeLoans, {
        existingRateDelta: rateDelta,
        proposedRateDelta: rateDelta,
        delayMonths,
        impactMode,
        futureResets: [],
      }),
    [activeLoans, rateDelta, delayMonths, impactMode]
  );

  const totalExtraInterest = results.reduce(
    (s, r) => s + r.additionalInterest,
    0
  );
  const totalStressedEmi = results.reduce((s, r) => s + r.stressedEmi, 0);
  const totalBaseEmi = results.reduce((s, r) => s + r.baseEmi, 0);
  const hasNegAmort = results.some((r) => r.negativeAmortisation);

  const shockSteps = [-1.0, -0.5, 0, 0.5, 1.0, 2.0, 3.0];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Interest Rate Stress Testing"
        description="Test repo-rate hikes or cuts (+/- 0.25% to 5.00%), delayed resets, and negative amortisation thresholds."
      />

      {hasNegAmort && (
        <Card className="p-4 border-[#DC2626] bg-red-50/60 dark:bg-red-950/30 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-semibold text-[#DC2626]">
              Negative Amortisation Detected
            </div>
            <p className="text-[var(--text-secondary)] mt-0.5">
              At +{rateDelta}% rate shock with a fixed EMI, monthly interest exceeds your
              EMI on one or more loans. Lenders will mandate an EMI increase or lump-sum
              payment.
            </p>
          </div>
        </Card>
      )}

      <Card>
        <CardBody className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <InputField
              label="Rate Shock (% points)"
              type="number"
              step={0.25}
              min={-5}
              max={5}
              value={rateDelta}
              onChange={(e) => setRateDelta(Number(e.target.value) || 0)}
            />
            <input
              type="range"
              min={-3}
              max={5}
              step={0.25}
              value={rateDelta}
              onChange={(e) => setRateDelta(Number(e.target.value))}
              className="w-full mt-2"
            />
          </div>

          <InputField
            label="Apply Change After (Months)"
            type="number"
            min={0}
            max={60}
            value={delayMonths}
            onChange={(e) => setDelayMonths(Number(e.target.value) || 0)}
            hint="0 = Immediate reset"
          />

          <SelectField
            label="Lender Adjustment Rule"
            value={impactMode}
            onChange={(e) =>
              setImpactMode(e.target.value as 'emi' | 'tenure' | 'both')
            }
          >
            <option value="emi">Adjust Monthly EMI (Keep Tenure)</option>
            <option value="tenure">Extend Tenure (Keep EMI Fixed)</option>
            <option value="both">Both (Extend Tenure First)</option>
          </SelectField>
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <KpiCard
          label="Stressed Portfolio EMI"
          value={formatINR(totalStressedEmi)}
          subvalue={`vs Current: ${formatINR(totalBaseEmi)} (${
            totalStressedEmi - totalBaseEmi >= 0 ? '+' : ''
          }${formatINR(totalStressedEmi - totalBaseEmi)}/mo)`}
        />
        <KpiCard
          label="Additional Interest Impact"
          value={formatINRCompact(totalExtraInterest)}
          trend={totalExtraInterest > 0 ? 'negative' : 'positive'}
        />
        <KpiCard
          label="Shock Applied"
          value={`${rateDelta >= 0 ? '+' : ''}${rateDelta.toFixed(2)}%`}
          subvalue={
            delayMonths === 0 ? 'Immediate' : `After ${delayMonths} months`
          }
        />
      </div>

      <Card>
        <CardHeader
          title="Rate Shock Impact Chart (-1% to +3%)"
          subtitle="Visualises extra interest cost across rate movements"
        />
        <CardBody className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={shockSteps.map((delta) => {
                const sim = simulateRateStress(activeLoans, {
                  existingRateDelta: delta,
                  proposedRateDelta: delta,
                  delayMonths: 0,
                  impactMode: 'emi',
                  futureResets: [],
                });
                return {
                  label: delta > 0 ? `+${delta}%` : `${delta}%`,
                  extraInterest: Math.round(
                    sim.reduce((s, x) => s + x.additionalInterest, 0)
                  ),
                };
              })}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis
                tickFormatter={(v) => formatINRCompact(v)}
                tick={{ fontSize: 11 }}
                width={64}
              />
              <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
              <Bar dataKey="extraInterest" name="Interest Change" radius={[6, 6, 0, 0]}>
                {shockSteps.map((delta, i) => (
                  <Cell
                    key={i}
                    fill={delta > 0 ? '#DC2626' : delta < 0 ? '#16A34A' : '#64748B'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Per-Loan Stress Breakdown" />
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-2.5">Loan</th>
                <th className="px-4 py-2.5 text-right">Base → Stressed Rate</th>
                <th className="px-4 py-2.5 text-right">Base → Stressed EMI</th>
                <th className="px-4 py-2.5 text-right">Stressed Tenure</th>
                <th className="px-4 py-2.5 text-right">Interest Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)] tabular-nums">
              {results.map((r) => (
                <tr key={r.loanId}>
                  <td className="px-4 py-2.5 font-medium">{r.loanName}</td>
                  <td className="px-4 py-2.5 text-right">
                    {formatPercent(r.baseRate)} → {formatPercent(r.stressedRate)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatINR(r.baseEmi)} → {formatINR(r.stressedEmi)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {r.negativeAmortisation ? (
                      <Badge variant="negative">Neg. Amort</Badge>
                    ) : r.stressedTenure !== null ? (
                      formatTenure(r.stressedTenure)
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Badge
                      variant={
                        r.additionalInterest > 0 ? 'negative' : 'positive'
                      }
                    >
                      {r.additionalInterest >= 0 ? '+' : ''}
                      {formatINRCompact(r.additionalInterest)}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Portfolio Rate Sensitivity Matrix"
          subtitle="Total portfolio EMI and extra interest across rate shocks"
        />
        <CardBody className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-center text-xs tabular-nums">
          {shockSteps.map((delta) => {
            const sim = simulateRateStress(activeLoans, {
              existingRateDelta: delta,
              proposedRateDelta: delta,
              delayMonths: 0,
              impactMode: 'emi',
              futureResets: [],
            });
            const extra = sim.reduce((s, x) => s + x.additionalInterest, 0);
            const emi = sim.reduce((s, x) => s + x.stressedEmi, 0);
            return (
              <div
                key={delta}
                className={`p-3 rounded-xl border border-[var(--border-color)] ${
                  delta > 0
                    ? 'bg-red-50/50 dark:bg-red-950/30'
                    : delta < 0
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/30'
                    : 'bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="font-semibold">
                  {delta > 0 ? `+${delta}%` : `${delta}%`}
                </div>
                <div className="text-[11px] mt-1">{formatINR(emi)}/mo</div>
                <div className="text-[10px] text-[var(--text-secondary)]">
                  {extra >= 0 ? '+' : ''}
                  {formatINRCompact(extra)} int
                </div>
              </div>
            );
          })}
        </CardBody>
      </Card>
    </div>
  );
}
