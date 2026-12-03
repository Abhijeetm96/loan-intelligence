'use client';

import React, { useState } from 'react';
import {
  Calculator,
  ShieldCheck,
  Home,
  Activity,
  GitCompare,
  Bookmark,
  FileSpreadsheet,
} from 'lucide-react';
import { LoanCalculatorModule } from './LoanCalculatorModule';
import { AffordabilityModule } from './AffordabilityModule';
import { PropertyLtvModule } from './PropertyLtvModule';
import { StressTestModule } from './StressTestModule';
import {
  LoanComparisonModule,
  ScenariosModule,
} from './ScenariosComparisonModule';
import { ReportsModule } from './ReportsSettingsModule';

type ToolTab =
  | 'calculator'
  | 'affordability'
  | 'ltv'
  | 'stress'
  | 'comparison'
  | 'scenarios'
  | 'reports';

const TOOL_TABS: Array<{
  id: ToolTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'calculator', label: 'EMI Calculator', icon: Calculator },
  { id: 'affordability', label: 'Affordability', icon: ShieldCheck },
  { id: 'ltv', label: 'Property & LTV', icon: Home },
  { id: 'stress', label: 'Rate Stress Test', icon: Activity },
  { id: 'comparison', label: 'Compare Offers', icon: GitCompare },
  { id: 'scenarios', label: 'Saved Scenarios', icon: Bookmark },
  { id: 'reports', label: 'Reports & Exports', icon: FileSpreadsheet },
];

export function FinancialToolsModule({
  defaultTab = 'calculator',
}: {
  defaultTab?: ToolTab;
}) {
  const [tab, setTab] = useState<ToolTab>(defaultTab);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {TOOL_TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer min-h-10 transition-colors ${
                active
                  ? 'bg-[#14532D] text-white border-transparent dark:bg-[#16A34A]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'calculator' && <LoanCalculatorModule />}
      {tab === 'affordability' && <AffordabilityModule />}
      {tab === 'ltv' && <PropertyLtvModule />}
      {tab === 'stress' && <StressTestModule />}
      {tab === 'comparison' && <LoanComparisonModule />}
      {tab === 'scenarios' && <ScenariosModule />}
      {tab === 'reports' && <ReportsModule />}
    </div>
  );
}
