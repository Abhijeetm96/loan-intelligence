'use client';

import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Wallet,
  RefreshCw,
  Zap,
  Wrench,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Menu,
  X,
  AlertTriangle,
  HelpCircle,
} from 'lucide-react';
import { useLoanStore, type ModuleId } from '@/store/useLoanStore';
import { formatINRCompact } from '@/lib/finance';
import { cn } from '@/lib/utils';
import { Badge, Button } from '@/components/ui/primitives';

interface NavItem {
  id: ModuleId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  matchModules: ModuleId[];
}

const PRIMARY_NAV: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Overview',
    description: 'Your debt & savings summary',
    icon: LayoutDashboard,
    matchModules: ['dashboard'],
  },
  {
    id: 'loans',
    label: 'My Loans',
    description: 'Loans, PDF import & schedule',
    icon: Wallet,
    matchModules: ['loans', 'amortisation'],
  },
  {
    id: 'refinancing',
    label: 'Switch & Save',
    description: 'Compare offers & transfer costs',
    icon: RefreshCw,
    matchModules: ['refinancing', 'charges', 'checklist'],
  },
  {
    id: 'repay_faster',
    label: 'Repay Faster',
    description: 'Extra payments & consolidation',
    icon: Zap,
    matchModules: ['repay_faster', 'prepayment', 'consolidation'],
  },
  {
    id: 'tools',
    label: 'Financial Tools',
    description: 'EMI calc, LTV, stress & reports',
    icon: Wrench,
    matchModules: [
      'tools',
      'calculator',
      'affordability',
      'ltv',
      'stress',
      'comparison',
      'scenarios',
      'reports',
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    theme,
    toggleTheme,
    uiMode,
    setUiMode,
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

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const activeLoans = loans.filter((l) => !l.isArchived);
  const totalOutstanding = activeLoans.reduce(
    (s, l) => s + l.outstandingPrincipal,
    0
  );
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
              <div className="w-8 h-8 rounded-xl bg-[#14532D] dark:bg-[#16A34A] flex items-center justify-center text-white font-bold text-sm">
                LI
              </div>
              <div className="leading-tight">
                <div className="text-sm font-semibold tracking-tight">
                  Loan Intelligence
                </div>
                <div className="text-[10px] text-[var(--text-secondary)]">
                  Personal Debt Assistant
                </div>
              </div>
            </div>
          )}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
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

        <nav
          className="flex-1 overflow-y-auto py-4 px-2.5 space-y-1.5"
          aria-label="Primary navigation"
        >
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = item.matchModules.includes(activeModule);
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer min-h-11',
                  active
                    ? 'bg-[#14532D] text-white dark:bg-[#16A34A]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && (
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {item.label}
                    </div>
                    <div
                      className={cn(
                        'text-[10px] truncate',
                        active ? 'text-white/80' : 'text-[var(--text-secondary)]'
                      )}
                    >
                      {item.description}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* Secondary Settings & Privacy */}
        <div className="p-2.5 border-t border-[var(--border-color)] space-y-2">
          <button
            onClick={() => handleNav('settings')}
            title={sidebarCollapsed ? 'Settings & Privacy' : undefined}
            className={cn(
              'w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer min-h-10',
              activeModule === 'settings'
                ? 'bg-[#334155] text-white'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            )}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Settings & Privacy</span>}
          </button>
          {!sidebarCollapsed && (
            <div className="px-3 pb-1 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>Stored on your device</span>
              <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            </div>
          )}
        </div>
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
                <div className="w-7 h-7 rounded-lg bg-[#14532D] text-white flex items-center justify-center text-xs font-bold">
                  LI
                </div>
                <span className="text-sm font-semibold">Loan Intelligence</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-[var(--text-secondary)] min-h-11 min-w-11 flex items-center justify-center"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = item.matchModules.includes(activeModule);
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left cursor-pointer min-h-11',
                      active
                        ? 'bg-[#14532D] text-white'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold">{item.label}</div>
                      <div
                        className={cn(
                          'text-[10px]',
                          active ? 'text-white/80' : 'text-[var(--text-secondary)]'
                        )}
                      >
                        {item.description}
                      </div>
                    </div>
                  </button>
                );
              })}
              <div className="pt-3 border-t border-[var(--border-color)]">
                <button
                  onClick={() => handleNav('settings')}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] min-h-11"
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span>Settings & Privacy</span>
                </button>
              </div>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Compact Topbar */}
        <header className="h-14 border-b border-[var(--border-color)] bg-[var(--bg-surface)]/95 backdrop-blur-xs sticky top-0 z-30 px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] min-h-10 min-w-10 flex items-center justify-center"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            {isDemoMode && (
              <Badge variant="warning" className="hidden sm:inline-flex">
                <AlertTriangle className="w-3 h-3" />
                Sample Data Active
              </Badge>
            )}

            {activeLoans.length > 0 && (
              <div className="hidden md:flex items-center gap-3 text-xs text-[var(--text-secondary)] tabular-nums">
                <span>
                  Owed:{' '}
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
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Simple vs Advanced Mode Toggle */}
            <div
              className="inline-flex items-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-0.5 text-[11px]"
              role="group"
              aria-label="Experience mode"
            >
              <button
                type="button"
                onClick={() => setUiMode('simple')}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer',
                  uiMode === 'simple'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                )}
              >
                Simple
              </button>
              <button
                type="button"
                onClick={() => setUiMode('advanced')}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer',
                  uiMode === 'advanced'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                )}
              >
                Advanced
              </button>
            </div>

            {isDemoMode ? (
              <Button variant="outline" size="sm" onClick={clearAllData}>
                Clear Sample
              </Button>
            ) : activeLoans.length === 0 ? (
              <Button variant="outline" size="sm" onClick={loadDemoProfile}>
                Try Sample Data
              </Button>
            ) : null}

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
                  <h2 className="text-base font-semibold">
                    How to Use Loan Intelligence
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Built to answer what you owe and how to pay less interest
                  </p>
                </div>
                <button
                  onClick={() => setHelpOpen(false)}
                  className="p-2 rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
                  aria-label="Close guide"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60">
                  <strong>Overview:</strong> Your total debt, monthly EMI, and
                  best ways to save money right now.
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60">
                  <strong>My Loans:</strong> Add loans manually or upload your
                  bank statement PDF (processed 100% on your device).
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60">
                  <strong>Switch &amp; Save:</strong> Step-by-step check to see
                  if switching lenders saves money after transfer fees.
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60">
                  <strong>Repay Faster:</strong> See how paying extra each month
                  or combining loans cuts years off your debt.
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <Button size="sm" onClick={() => setHelpOpen(false)}>
                  Got it
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Bottom Nav (5 Primary Sections, >=44px touch targets) */}
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 h-16 bg-[var(--bg-surface)] border-t border-[var(--border-color)] flex items-center justify-around px-1 z-30"
          aria-label="Mobile navigation"
        >
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = item.matchModules.includes(activeModule);
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-medium min-h-11 min-w-14',
                  active
                    ? 'text-[#14532D] dark:text-[#22C55E] font-semibold'
                    : 'text-[var(--text-secondary)]'
                )}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-[64px]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
