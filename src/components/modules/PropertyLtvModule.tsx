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
import { AlertTriangle, Info } from 'lucide-react';
import { useLoanStore } from '@/store/useLoanStore';
import {
  calculateLTV,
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

export function PropertyLtvModule() {
  const { propertyLtv, updatePropertyLtv } = useLoanStore();

  const res = useMemo(() => calculateLTV(propertyLtv), [propertyLtv]);

  const equityData = [
    {
      name: 'Proposed Secured Debt',
      value: Math.round(
        propertyLtv.proposedSecuredDebt +
          propertyLtv.additionalTopUp +
          propertyLtv.financedCharges
      ),
    },
    { name: 'Remaining Property Equity', value: Math.round(res.propertyEquity) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Property & LTV Calculator"
        description="Assess loan-to-value limits, collateral equity, funding shortfalls, and top-up borrowing capacity."
      />

      {res.exceedsMaxLtv && (
        <Card className="p-4 border-[#DC2626] bg-red-50/60 dark:bg-red-950/30 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-semibold text-[#DC2626]">
              Proposed Secured Borrowing Exceeds {propertyLtv.maxLtvPercent}% LTV Limit
            </div>
            <p className="text-[var(--text-secondary)] mt-0.5">
              Funding shortfall of {formatINRCompact(res.fundingShortfall)}. Minimum
              assessed property value required:{' '}
              {formatINRCompact(res.minPropertyValueRequired)}.
            </p>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5">
          <CardHeader title="Property & Collateral Inputs" />
          <CardBody className="space-y-3">
            <InputField
              label="Property Market Value (₹)"
              type="number"
              step={100000}
              value={propertyLtv.marketValue}
              onChange={(e) =>
                updatePropertyLtv({ marketValue: Number(e.target.value) || 0 })
              }
              hint={formatINRCompact(propertyLtv.marketValue)}
            />
            <InputField
              label="Lender-Assessed Valuation (₹)"
              type="number"
              step={100000}
              value={propertyLtv.assessedValue}
              onChange={(e) =>
                updatePropertyLtv({ assessedValue: Number(e.target.value) || 0 })
              }
              hint={formatINRCompact(propertyLtv.assessedValue)}
            />
            <InputField
              label="Existing Secured Debt (₹)"
              type="number"
              step={50000}
              value={propertyLtv.existingSecuredDebt}
              onChange={(e) =>
                updatePropertyLtv({
                  existingSecuredDebt: Number(e.target.value) || 0,
                })
              }
            />
            <InputField
              label="Proposed Secured Debt (₹)"
              type="number"
              step={50000}
              value={propertyLtv.proposedSecuredDebt}
              onChange={(e) =>
                updatePropertyLtv({
                  proposedSecuredDebt: Number(e.target.value) || 0,
                })
              }
            />
            <div className="grid grid-cols-3 gap-2">
              <InputField
                label="Max LTV (%)"
                type="number"
                step={1}
                value={propertyLtv.maxLtvPercent}
                onChange={(e) =>
                  updatePropertyLtv({
                    maxLtvPercent: Number(e.target.value) || 75,
                  })
                }
              />
              <InputField
                label="Top-Up (₹)"
                type="number"
                step={50000}
                value={propertyLtv.additionalTopUp}
                onChange={(e) =>
                  updatePropertyLtv({
                    additionalTopUp: Number(e.target.value) || 0,
                  })
                }
              />
              <InputField
                label="Financed Fees (₹)"
                type="number"
                step={5000}
                value={propertyLtv.financedCharges}
                onChange={(e) =>
                  updatePropertyLtv({
                    financedCharges: Number(e.target.value) || 0,
                  })
                }
              />
            </div>

            <div className="p-3 rounded-xl bg-[var(--bg-subtle)] text-[11px] text-[var(--text-secondary)] flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Assumed LTV eligibility is indicative and does not guarantee lender
                approval or legal/technical valuation clearance.
              </span>
            </div>
          </CardBody>
        </Card>

        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <KpiCard
              label="Proposed LTV Ratio"
              value={formatPercent(res.proposedLtvPercent)}
              subvalue={`Current LTV: ${formatPercent(
                res.currentLtvPercent
              )} · Cap: ${propertyLtv.maxLtvPercent}%`}
              trend={res.exceedsMaxLtv ? 'negative' : 'positive'}
            />
            <KpiCard
              label="Max Assumed Eligible Borrowing"
              value={formatINRCompact(res.maxEligibleBorrowing)}
              subvalue={
                res.fundingShortfall > 0
                  ? `Shortfall: ${formatINRCompact(res.fundingShortfall)}`
                  : `Remaining Capacity: ${formatINRCompact(res.remainingCapacity)}`
              }
            />
            <KpiCard
              label="Net Property Equity"
              value={formatINRCompact(res.propertyEquity)}
              subvalue={`Market Value: ${formatINRCompact(propertyLtv.marketValue)}`}
            />
            <KpiCard
              label="Additional Collateral Exposure"
              value={formatINRCompact(res.additionalCollateralExposure)}
              subvalue={`Min Valuation Needed: ${formatINRCompact(
                res.minPropertyValueRequired
              )}`}
            />
          </div>

          <Card>
            <CardHeader title="Property Equity Breakdown" />
            <CardBody className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={equityData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                  >
                    <Cell fill="#175873" />
                    <Cell fill="#3DA59C" />
                  </Pie>
                  <RechartsTooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
