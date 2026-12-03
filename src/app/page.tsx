'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AppShell } from '@/components/layout/AppShell';
import { useLoanStore } from '@/store/useLoanStore';
import { DashboardModule } from '@/components/modules/DashboardModule';
import { LoanCalculatorModule } from '@/components/modules/LoanCalculatorModule';
import { MyLoansModule } from '@/components/modules/MyLoansModule';
import { RefinancingModule } from '@/components/modules/RefinancingModule';
import { ChargesModule } from '@/components/modules/ChargesModule';
import { ConsolidationModule } from '@/components/modules/ConsolidationModule';
import { PrepaymentModule } from '@/components/modules/PrepaymentModule';
import { StressTestModule } from '@/components/modules/StressTestModule';
import { PropertyLtvModule } from '@/components/modules/PropertyLtvModule';
import { AffordabilityModule } from '@/components/modules/AffordabilityModule';
import { AmortisationModule } from '@/components/modules/AmortisationModule';
import { DueDiligenceModule } from '@/components/modules/DueDiligenceModule';
import {
  LoanComparisonModule,
  ScenariosModule,
} from '@/components/modules/ScenariosComparisonModule';
import {
  ReportsModule,
  SettingsModule,
} from '@/components/modules/ReportsSettingsModule';
import { RepayFasterModule } from '@/components/modules/RepayFasterModule';
import { FinancialToolsModule } from '@/components/modules/FinancialToolsModule';

export default function HomePage() {
  const { activeModule } = useLoanStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardModule />;
      case 'calculator':
        return <LoanCalculatorModule />;
      case 'loans':
        return <MyLoansModule />;
      case 'refinancing':
        return <RefinancingModule />;
      case 'repay_faster':
        return <RepayFasterModule />;
      case 'tools':
        return <FinancialToolsModule />;
      case 'charges':
        return <ChargesModule />;
      case 'consolidation':
        return <ConsolidationModule />;
      case 'prepayment':
        return <PrepaymentModule />;
      case 'stress':
        return <StressTestModule />;
      case 'ltv':
        return <PropertyLtvModule />;
      case 'affordability':
        return <AffordabilityModule />;
      case 'amortisation':
        return <AmortisationModule />;
      case 'checklist':
        return <DueDiligenceModule />;
      case 'comparison':
        return <LoanComparisonModule />;
      case 'scenarios':
        return <ScenariosModule />;
      case 'reports':
        return <ReportsModule />;
      case 'settings':
        return <SettingsModule />;
      default:
        return <DashboardModule />;
    }
  };

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-page)] text-xs text-[var(--text-secondary)]">
        Loading Loan Intelligence…
      </div>
    );
  }

  return (
    <AppShell>
      <AnimatePresence mode="wait">
        <motion.div
          key={activeModule}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15 }}
        >
          {renderModule()}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}
