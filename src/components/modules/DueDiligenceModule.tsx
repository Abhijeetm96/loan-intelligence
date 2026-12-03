'use client';

import React from 'react';
import { Info } from 'lucide-react';
import { useLoanStore } from '@/store/useLoanStore';
import type { ChecklistStatus } from '@/lib/finance';
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  KpiCard,
  PageHeader,
} from '@/components/ui/primitives';

export function DueDiligenceModule() {
  const { dueDiligence, updateDueDiligence } = useLoanStore();

  const verifiedCount = dueDiligence.filter((d) => d.status === 'verified').length;
  const concernCount = dueDiligence.filter((d) => d.status === 'concern').length;
  const pendingCount = dueDiligence.filter((d) => d.status === 'pending').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Contractual Risk & Due Diligence"
        description="Track sanction letter clauses, KFS, APR, spread revision rights, and collateral handover steps."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <KpiCard
          label="Verified Clauses"
          value={`${verifiedCount} / ${dueDiligence.length}`}
          trend="positive"
        />
        <KpiCard
          label="Unresolved Concerns"
          value={`${concernCount}`}
          trend={concernCount > 0 ? 'negative' : 'neutral'}
        />
        <KpiCard label="Pending Review" value={`${pendingCount}`} />
      </div>

      <Card className="p-3.5 bg-[var(--bg-subtle)]/60 flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Completing this checklist helps surface common contractual risks but does not
          constitute legal advice or guarantee the safety of a loan agreement.
        </span>
      </Card>

      <div className="space-y-2.5">
        {dueDiligence.map((item) => {
          const badgeVar =
            item.status === 'verified'
              ? 'positive'
              : item.status === 'concern'
              ? 'negative'
              : item.status === 'na'
              ? 'neutral'
              : 'warning';
          return (
            <Card key={item.id}>
              <CardBody className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold">{item.title}</span>
                    <Badge variant="neutral">{item.category}</Badge>
                    <Badge variant={badgeVar}>{item.status.toUpperCase()}</Badge>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {item.description}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                  <input
                    placeholder="Add verification note..."
                    value={item.notes}
                    onChange={(e) =>
                      updateDueDiligence(item.id, { notes: e.target.value })
                    }
                    className="h-8 px-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs w-full sm:w-52"
                  />
                  <select
                    value={item.status}
                    onChange={(e) =>
                      updateDueDiligence(item.id, {
                        status: e.target.value as ChecklistStatus,
                      })
                    }
                    className="h-8 px-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs"
                  >
                    <option value="pending">Pending</option>
                    <option value="verified">Verified</option>
                    <option value="concern">Concern</option>
                    <option value="na">Not Applicable</option>
                  </select>
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
