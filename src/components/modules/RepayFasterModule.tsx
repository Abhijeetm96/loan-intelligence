'use client';

import React, { useState } from 'react';
import { PrepaymentModule } from './PrepaymentModule';
import { ConsolidationModule } from './ConsolidationModule';

export function RepayFasterModule({
  defaultTab = 'prepayment',
}: {
  defaultTab?: 'prepayment' | 'consolidation';
}) {
  const [tab, setTab] = useState<'prepayment' | 'consolidation'>(defaultTab);

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-1 text-xs">
        <button
          type="button"
          onClick={() => setTab('prepayment')}
          className={`px-4 py-2 rounded-lg font-medium cursor-pointer min-h-10 ${
            tab === 'prepayment'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          Extra Payments &amp; Payoff Order
        </button>
        <button
          type="button"
          onClick={() => setTab('consolidation')}
          className={`px-4 py-2 rounded-lg font-medium cursor-pointer min-h-10 ${
            tab === 'consolidation'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          Combine Loans (Consolidation)
        </button>
      </div>

      {tab === 'prepayment' ? <PrepaymentModule /> : <ConsolidationModule />}
    </div>
  );
}
