'use client';

import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Calculator,
  Wallet,
  RefreshCw,
  Layers,
  Zap,
  GitCompare,
  Activity,
  Home,
  ShieldCheck,
  Table2,
  ReceiptIndianRupee,
  ClipboardCheck,
  Bookmark,
  FileSpreadsheet,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Menu,
  X,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  HelpCircle,
} from 'lucide-react';
import { useLoanStore, type ModuleId } from '@/store/useLoanStore';
import { formatINRCompact } from '@/lib/finance';
import { cn } from '@/lib/utils';
import { Badge, Button } from '@/components/ui/primitives';

interface NavGroup {
  label: string;
  defaultOpen?: boolean;
  items: Array<{
    id: ModuleId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Start Here (Core Flow)',
    defaultOpen: true,
    items: [
      { id: 'dashboard', label: '1. Overview', icon: LayoutDashboard },
      { id: 'loans', label: 'My Loans', icon: Wallet },
      { id: 'refinancing', label: '3. Refinance Studio', icon: RefreshCw },
      { id: 'calculator', label: '4. EMI Calculator', icon: Calculator },
    ],
  },
  {
    label: 'Optimise & Stress Test',
    defaultOpen: true,
    items: [
      { id: 'charges', label: 'Charges & Fees', icon: ReceiptIndianRupee },
      { id: 'consolidation', label: 'Debt Consolidation', icon: Layers },
      { id: 'prepayment', label: 'Prepayment Simulator', icon: Zap },
      { id: 'stress', label: 'Rate Stress Test', icon: Activity },
    ],
  },
  {
    label: 'Planning, Reports & Settings',
    defaultOpen: false,
    items: [
      { id: 'ltv', label: 'Property & LTV', icon: Home },
      { id: 'affordability', label: 'Affordability', icon: ShieldCheck },
      { id: 'amortisation', label: 'Amortisation Schedule', icon: Table2 },
      { id: 'comparison', label: 'Loan Comparison', icon: GitCompare },
      { id: 'checklist', label: 'Due Diligence', icon: ClipboardCheck },
      { id: 'scenarios', label: 'Saved Scenarios', icon: Bookmark },
      { id: 'reports', label: 'Reports & Exports', icon: FileSpreadsheet },
      { id: 'settings', label: 'Settings & Privacy', icon: Settings },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    theme,
    toggleTheme,
    activeModule,
    setActiveModule,
    sidebarCollapsed,
    setSidebarCollapsed,
    loans,
    isDemoMode,
    loadDemoProfile,
    clearAllData,
  } = useLoanStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'Start Here (Core Flow)': true,
    'Optimise & Stress Test': true,
    'Planning, Reports & Settings': false,
  });

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const activeLoans = loans.filter((l) => !l.isArchived);
  const totalOutstanding = activeLoans.reduce((s, l) => s + l.outstandingPrincipal, 0);
  const totalEmi = activeLoans.reduce((s, l) => s + l.currentEmi, 0);

  const handleNav = (id: ModuleId) => {
    setActiveModule(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col border-r border-[var(--border-color)] bg-[var(--bg-surface)] transition-all duration-200 shrink-0 sticky top-0 h-screen',
          sidebarCollapsed ? 'w-16' : 'w-64'
        )}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border-color)]">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#175873] flex items-center justify-center text-white font-bold text-sm">
                LI
              </div>
              <div className="leading-tight">
                <div className="text-sm font-semibold tracking-tight">
                  Loan Intelligence
                </div>
                <div className="text-[10px] text-[var(--text-secondary)]">
                  Debt & Refinance Analytics
                </div>
              </div>
            </div>
          )}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-3">
          {NAV_GROUPS.map((group) => {
            const isOpen = sidebarCollapsed || openGroups[group.label] !== false;
            return (
              <div key={group.label}>
                {!sidebarCollapsed && (
                  <button
                    onClick={() => toggleGroup(group.label)}
                    className="w-full flex items-center justify-between px-2.5 mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>{group.label}</span>
                    {isOpen ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                )}
                {isOpen && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeModule === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleNav(item.id)}
                          title={sidebarCollapsed ? item.label : undefined}
                          className={cn(
                            'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer',
                            active
                              ? 'bg-[#175873] text-white'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                          )}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {!sidebarCollapsed && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {!sidebarCollapsed && (
          <div className="p-3 border-t border-[var(--border-color)] text-[11px] text-[var(--text-secondary)]">
            <div className="flex items-center justify-between">
              <span>Local-only storage</span>
              <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            </div>
            <div className="mt-1 opacity-75">MarketInsiderZ Utility</div>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[var(--bg-surface)] h-full flex flex-col border-r border-[var(--border-color)] z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border-color)]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#175873] text-white flex items-center justify-center text-xs font-bold">
                  LI
                </div>
                <span className="text-sm font-semibold">Loan Intelligence</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-secondary)]"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-4">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  <div className="px-2 mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeModule === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleNav(item.id)}
                          className={cn(
                            'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer',
                            active
                              ? 'bg-[#175873] text-white'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                          )}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Compact Topbar */}
        <header className="h-14 border-b border-[var(--border-color)] bg-[var(--bg-surface)]/90 backdrop-blur-xs sticky top-0 z-30 px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)]"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            {isDemoMode && (
              <Badge variant="warning" className="hidden sm:inline-flex">
                <AlertTriangle className="w-3 h-3" />
                Demo Profile (Unverified Assumptions)
              </Badge>
            )}
            <div className="hidden md:flex items-center gap-3 text-xs text-[var(--text-secondary)] tabular-nums">
              <span>
                Debt:{' '}
                <strong className="text-[var(--text-primary)]">
                  {formatINRCompact(totalOutstanding)}
                </strong>
              </span>
              <span className="opacity-40">|</span>
              <span>
                EMI:{' '}
                <strong className="text-[var(--text-primary)]">
                  {formatINRCompact(totalEmi)}/mo
                </strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isDemoMode ? (
              <Button
                variant="outline"
                size="sm"
                onClick={clearAllData}
                title="Clear demo loans and start with an empty profile"
              >
                Start Empty
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={loadDemoProfile}
                title="Load preconfigured demonstration portfolio"
              >
                Load Demo
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setHelpOpen(true)}
              aria-label="How this tool works"
              title="Plain-English Guide"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline text-xs">Guide</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              title="Toggle light/dark theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </Button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-3.5 sm:p-4 lg:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Plain-English Guide Modal */}
        {helpOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="w-full max-w-lg rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 shadow-xl space-y-4 max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
                <div>
                  <h2 className="text-base font-semibold">How to Use Loan Intelligence</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    A simple 4-step guide — no finance background needed
                  </p>
                </div>
                <button
                  onClick={() => setHelpOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
                  aria-label="Close guide"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60">
                  <strong>1. Overview:</strong> Shows your total remaining debt, monthly EMI, and how much you could save by switching lenders or prepaying.
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60">
                  <strong>2. My Loans:</strong> Upload your bank statement PDF (processed 100% on your device) or edit your loans manually. Click <em>Start Empty</em> at the top to clear the demo loans.
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60">
                  <strong>3. Refinance Studio:</strong> Compares your current loans against a new lender offer, automatically adding bank & Karnataka MODT/stamp duty charges so you see your <strong>true net profit</strong>.
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60">
                  <strong>4. Prepayment & Consolidation:</strong> Test paying extra every month to close loans years earlier, or check if merging loans actually saves money.
                </div>
              </div>

              <div className="border-t border-[var(--border-color)] pt-3 space-y-1.5 text-[11px] text-[var(--text-secondary)]">
                <div className="font-semibold text-[var(--text-primary)]">Quick Glossary</div>
                <div><strong>Net Savings:</strong> Total interest saved minus all bank & government transfer fees.</div>
                <div><strong>NPV (Today&apos;s Value):</strong> What future savings are worth in today&apos;s money.</div>
                <div><strong>MODT / Stamp Duty:</strong> State government fee for registering a new home loan mortgage.</div>
                <div><strong>LTV (Loan-to-Value):</strong> Total secured loans divided by your property&apos;s value (typically capped at 75%–80%).</div>
                <div><strong>FOIR:</strong> Share of your monthly income going toward EMIs (banks prefer under 50%).</div>
              </div>

              <div className="flex justify-end pt-1">
                <Button size="sm" onClick={() => setHelpOpen(false)}>
                  Got it
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-[var(--bg-surface)] border-t border-[var(--border-color)] flex items-center justify-around px-2 z-30">
          {(
            [
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'loans', label: 'Loans', icon: Wallet },
              { id: 'refinancing', label: 'Refinance', icon: RefreshCw },
              { id: 'calculator', label: 'Calc', icon: Calculator },
              { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium',
                  active
                    ? 'text-[#175873] dark:text-[#3DA59C]'
                    : 'text-[var(--text-secondary)]'
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
