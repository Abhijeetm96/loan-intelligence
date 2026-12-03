'use client';

import React, { useMemo, useState } from 'react';
import { ExternalLink, Plus, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { useLoanStore } from '@/store/useLoanStore';
import {
  calculateFeesBreakdown,
  formatINR,
  formatINRCompact,
  simulateRefinancing,
  SUPPORTED_LENDERS,
  SUPPORTED_STATES,
  type ChargeBasis,
  type ChargeFrequency,
  type CostScenarioMode,
  type LoanCharge,
} from '@/lib/finance';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  KpiCard,
  PageHeader,
  SelectField,
} from '@/components/ui/primitives';

export function ChargesModule() {
  const {
    loans,
    selectedLoanIds,
    offers,
    charges,
    strategy,
    discountRate,
    addCharge,
    updateCharge,
    removeCharge,
    existingLenderId,
    proposedLenderId,
    propertyState,
    costScenario,
    separateMortgageInstruments,
    setAutoChargeContext,
    refreshChargesFromRegistry,
    registryVersion,
    registryRecords,
    updateRegistryRecord,
    resetRegistry,
  } = useLoanStore();

  const [showRegistryAdmin, setShowRegistryAdmin] = useState(false);

  const activeLoans = useMemo(() => loans.filter((l) => !l.isArchived), [loans]);
  const targetLoans = useMemo(
    () =>
      selectedLoanIds.length > 0
        ? activeLoans.filter((l) => selectedLoanIds.includes(l.id))
        : activeLoans,
    [activeLoans, selectedLoanIds]
  );

  const breakdown = useMemo(
    () => calculateFeesBreakdown(charges, targetLoans),
    [charges, targetLoans]
  );

  const upfrontVsFinanced = useMemo(() => {
    const up = simulateRefinancing({
      loans: activeLoans,
      selectedLoanIds,
      offers,
      charges,
      strategy,
      discountRate,
      feeMode: 'upfront',
    });
    const fin = simulateRefinancing({
      loans: activeLoans,
      selectedLoanIds,
      offers,
      charges,
      strategy,
      discountRate,
      feeMode: 'financed',
    });
    return {
      up,
      fin,
      extraInterestCost: fin.proposedFutureInterest - up.proposedFutureInterest,
      extraEmi: fin.proposedTotalEmi - up.proposedTotalEmi,
    };
  }, [activeLoans, selectedLoanIds, offers, charges, strategy, discountRate]);

  const handleAddCharge = () => {
    const c: LoanCharge = {
      id: `chg-${Date.now()}`,
      name: 'Custom Fee',
      category: 'other',
      enabled: true,
      basis: 'fixed',
      value: 2500,
      gstRate: 18,
      frequency: 'one_time',
      applicableLoanId: 'all',
      paidMode: 'upfront',
      isProvisional: false,
    };
    addCharge(c);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Charges & Hidden Cost Engine"
        description="Configure lender fees, state-specific stamp duty, GST, foreclosure penalties, and compare upfront vs financed fee impact."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowRegistryAdmin(!showRegistryAdmin)}
            >
              {showRegistryAdmin ? 'Hide Registry Admin' : `Registry Admin (v${registryVersion})`}
            </Button>
            <Button variant="outline" size="sm" onClick={refreshChargesFromRegistry}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh from Registry
            </Button>
            <Button size="sm" onClick={handleAddCharge}>
              <Plus className="w-4 h-4" />
              Add Custom Charge
            </Button>
          </div>
        }
      />

      {/* Automatic Lender & State Charge Selector */}
      <Card>
        <CardBody className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
            <option value="low_cost">Low-Cost (Waivers)</option>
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
        </CardBody>
      </Card>

      {showRegistryAdmin && (
        <Card className="border-[#175873]">
          <CardHeader
            title={`Central Charges Registry Admin (v${registryVersion})`}
            subtitle="Update official lender/state schedules, verification dates, and source URLs without altering the calculation engine."
            action={
              <Button variant="outline" size="sm" onClick={resetRegistry}>
                <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
              </Button>
            }
          />
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] sticky top-0">
                <tr>
                  <th className="px-3 py-2">Lender/State</th>
                  <th className="px-3 py-2">Charge Name</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Fixed / %</th>
                  <th className="px-3 py-2">GST</th>
                  <th className="px-3 py-2">Verified</th>
                  <th className="px-3 py-2">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)] tabular-nums">
                {registryRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td className="px-3 py-2 uppercase text-[11px] font-medium">
                      {rec.lenderId === 'state' ? rec.state : rec.lenderId}
                    </td>
                    <td className="px-3 py-2 font-medium">{rec.chargeName}</td>
                    <td className="px-3 py-2">
                      <Badge variant="neutral">
                        {rec.verificationStatus.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        step={0.05}
                        className="h-7 px-2 rounded border border-[var(--border-color)] bg-[var(--bg-surface)] w-20"
                        value={
                          rec.calculationMethod === 'fixed'
                            ? rec.fixedAmount
                            : rec.percentageRate
                        }
                        onChange={(e) => {
                          const v = Number(e.target.value) || 0;
                          updateRegistryRecord(
                            rec.id,
                            rec.calculationMethod === 'fixed'
                              ? { fixedAmount: v }
                              : { percentageRate: v }
                          );
                        }}
                      />
                    </td>
                    <td className="px-3 py-2">
                      {rec.gstApplicable ? `${rec.gstPercentage}%` : 'Exempt'}
                    </td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">
                      {rec.lastVerifiedDate}
                    </td>
                    <td className="px-3 py-2">
                      {rec.sourceUrl ? (
                        <a
                          href={rec.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#175873] dark:text-[#3DA59C] hover:underline"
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
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          label="Total One-Time Charges (incl. GST)"
          value={formatINR(breakdown.totalOneTime)}
          subvalue={`GST Component: ${formatINR(breakdown.totalGst)}`}
        />
        <KpiCard
          label="Upfront vs Financed Split"
          value={formatINR(breakdown.totalUpfront)}
          subvalue={`Financed in Loan: ${formatINR(breakdown.totalFinanced)}`}
        />
        <KpiCard
          label="Cost of Financing All Fees"
          value={formatINR(upfrontVsFinanced.extraInterestCost)}
          subvalue={`Adds ${formatINR(upfrontVsFinanced.extraEmi)}/mo to EMI`}
          trend="negative"
        />
        <KpiCard
          label="Recurring Annual / Monthly"
          value={formatINR(breakdown.totalRecurringAnnual)}
          subvalue={`Monthly recurring: ${formatINR(breakdown.totalRecurringMonthly)}`}
        />
      </div>

      {/* Fee Financing Comparison */}
      <Card>
        <CardHeader
          title="Upfront vs Financed Fee Comparison"
          subtitle="Financed charges are capitalised into principal — never double-counted in total cash outflow"
        />
        <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs tabular-nums">
          <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)]/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Option 1: Pay All Charges Upfront</span>
              <Badge variant="positive">Lower Lifetime Cost</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Financed Principal</span>
              <span>{formatINR(upfrontVsFinanced.up.proposedPrincipalWithFinancedFees)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Upfront Cash Needed</span>
              <span>{formatINR(upfrontVsFinanced.up.totalUpfrontCharges)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Proposed EMI</span>
              <span>{formatINR(upfrontVsFinanced.up.proposedTotalEmi)}</span>
            </div>
            <div className="flex justify-between font-semibold pt-1 border-t border-[var(--border-color)]">
              <span>Total Cash Outflow</span>
              <span>{formatINRCompact(upfrontVsFinanced.up.totalProposedOutflow)}</span>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)]/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Option 2: Finance All Charges</span>
              <Badge variant="warning">Zero Upfront Cash</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Financed Principal</span>
              <span>{formatINR(upfrontVsFinanced.fin.proposedPrincipalWithFinancedFees)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Upfront Cash Needed</span>
              <span>{formatINR(upfrontVsFinanced.fin.totalUpfrontCharges)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Proposed EMI</span>
              <span>{formatINR(upfrontVsFinanced.fin.proposedTotalEmi)}</span>
            </div>
            <div className="flex justify-between font-semibold pt-1 border-t border-[var(--border-color)]">
              <span>Total Cash Outflow</span>
              <span>{formatINRCompact(upfrontVsFinanced.fin.totalProposedOutflow)}</span>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Configurable Charges Table */}
      <Card>
        <CardHeader
          title="Configurable Charges & Statutory Assumptions"
          subtitle="Enable/disable individual fees, adjust rates, GST, caps, or payment mode"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <tr>
                <th className="px-3 py-2.5">On</th>
                <th className="px-3 py-2.5">Charge Name</th>
                <th className="px-3 py-2.5">Basis</th>
                <th className="px-3 py-2.5">Value (₹ / %)</th>
                <th className="px-3 py-2.5">GST %</th>
                <th className="px-3 py-2.5">Loan Scope</th>
                <th className="px-3 py-2.5">Mode</th>
                <th className="px-3 py-2.5 text-right">Computed (incl. GST)</th>
                <th className="px-3 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)] tabular-nums">
              {charges.map((ch) => {
                const item = breakdown.items.find((i) => i.charge.id === ch.id);
                return (
                  <tr key={ch.id} className={!ch.enabled ? 'opacity-50' : ''}>
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={ch.enabled}
                        onChange={(e) =>
                          updateCharge(ch.id, { enabled: e.target.checked })
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        className="h-8 px-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs w-48"
                        value={ch.name}
                        onChange={(e) =>
                          updateCharge(ch.id, { name: e.target.value })
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        className="h-8 px-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs"
                        value={ch.basis}
                        onChange={(e) =>
                          updateCharge(ch.id, {
                            basis: e.target.value as ChargeBasis,
                          })
                        }
                      >
                        <option value="fixed">Fixed ₹</option>
                        <option value="pct_outstanding">% Outstanding</option>
                        <option value="pct_sanctioned">% Sanctioned</option>
                        <option value="custom">% Custom Base</option>
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        step={0.05}
                        className="h-8 px-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs w-24"
                        value={ch.value}
                        onChange={(e) =>
                          updateCharge(ch.id, {
                            value: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        className="h-8 px-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs w-16"
                        value={ch.gstRate}
                        onChange={(e) =>
                          updateCharge(ch.id, {
                            gstRate: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        className="h-8 px-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs max-w-[140px]"
                        value={ch.applicableLoanId || 'all'}
                        onChange={(e) =>
                          updateCharge(ch.id, {
                            applicableLoanId: e.target.value,
                          })
                        }
                      >
                        <option value="all">All Selected</option>
                        {activeLoans.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <select
                        className="h-8 px-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs"
                        value={
                          ch.frequency === 'one_time' ? ch.paidMode : ch.frequency
                        }
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === 'upfront' || v === 'financed') {
                            updateCharge(ch.id, {
                              frequency: 'one_time',
                              paidMode: v,
                            });
                          } else {
                            updateCharge(ch.id, {
                              frequency: v as ChargeFrequency,
                            });
                          }
                        }}
                      >
                        <option value="upfront">Upfront</option>
                        <option value="financed">Financed</option>
                        <option value="recurring_annual">Annual</option>
                        <option value="recurring_monthly">Monthly</option>
                      </select>
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {formatINR(item?.totalAmount || 0)}
                    </td>
                    <td className="px-3 py-2">
                      <button
                        onClick={() => removeCharge(ch.id)}
                        className="text-[var(--text-secondary)] hover:text-[#DC2626] cursor-pointer"
                        aria-label="Remove charge"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
