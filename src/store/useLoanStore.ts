'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  createDemoCharges,
  createDemoLoans,
  createDemoOffers,
  createInitialDueDiligenceChecklist,
  DEFAULT_CHARGES_REGISTRY,
  DEMO_AFFORDABILITY,
  DEMO_PROPERTY_LTV,
  REGISTRY_VERSION,
  resolveChargesFromRegistry,
  type AffordabilityInput,
  type ChargeRegistryRecord,
  type CostScenarioMode,
  type DueDiligenceItem,
  type LoanCharge,
  type LoanProfile,
  type PropertyLTVInput,
  type ProposedLoanOffer,
  type RefinanceStrategy,
  type SavedScenario,
} from '@/lib/finance';

export type ModuleId =
  | 'dashboard'
  | 'calculator'
  | 'loans'
  | 'refinancing'
  | 'consolidation'
  | 'prepayment'
  | 'comparison'
  | 'stress'
  | 'ltv'
  | 'affordability'
  | 'amortisation'
  | 'charges'
  | 'checklist'
  | 'scenarios'
  | 'reports'
  | 'settings';

export interface LoanStoreState {
  theme: 'light' | 'dark';
  activeModule: ModuleId;
  sidebarCollapsed: boolean;
  chartGranularity: 'monthly' | 'yearly';
  isDemoMode: boolean;

  loans: LoanProfile[];
  selectedLoanIds: string[];
  offers: Record<string, ProposedLoanOffer>;
  charges: LoanCharge[];
  existingLenderId: string;
  proposedLenderId: string;
  propertyState: string;
  costScenario: CostScenarioMode;
  separateMortgageInstruments: boolean;
  registryVersion: string;
  registryRecords: ChargeRegistryRecord[];
  strategy: RefinanceStrategy;
  customEmi: number;
  customTenureMonths: number;
  discountRate: number;
  feeMode: 'upfront' | 'financed' | 'mixed';

  propertyLtv: PropertyLTVInput;
  affordability: AffordabilityInput;
  dueDiligence: DueDiligenceItem[];
  scenarios: SavedScenario[];

  // Actions
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setActiveModule: (mod: ModuleId) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setChartGranularity: (granularity: 'monthly' | 'yearly') => void;

  addLoan: (loan: LoanProfile) => void;
  updateLoan: (id: string, patch: Partial<LoanProfile>) => void;
  duplicateLoan: (id: string) => void;
  archiveLoan: (id: string) => void;
  removeLoan: (id: string) => void;

  toggleLoanSelection: (id: string) => void;
  setSelectedLoanIds: (ids: string[]) => void;

  updateOffer: (loanId: string, patch: Partial<ProposedLoanOffer>) => void;
  setStrategy: (strategy: RefinanceStrategy) => void;
  setCustomEmi: (emi: number) => void;
  setCustomTenureMonths: (months: number) => void;
  setDiscountRate: (rate: number) => void;
  setFeeMode: (mode: 'upfront' | 'financed' | 'mixed') => void;

  addCharge: (charge: LoanCharge) => void;
  updateCharge: (id: string, patch: Partial<LoanCharge>) => void;
  removeCharge: (id: string) => void;
  setAutoChargeContext: (patch: {
    existingLenderId?: string;
    proposedLenderId?: string;
    propertyState?: string;
    costScenario?: CostScenarioMode;
    separateMortgageInstruments?: boolean;
  }) => void;
  refreshChargesFromRegistry: () => void;
  updateRegistryRecord: (id: string, patch: Partial<ChargeRegistryRecord>) => void;
  resetRegistry: () => void;

  updatePropertyLtv: (patch: Partial<PropertyLTVInput>) => void;
  updateAffordability: (patch: Partial<AffordabilityInput>) => void;
  updateDueDiligence: (id: string, patch: Partial<DueDiligenceItem>) => void;

  saveScenario: (scenario: SavedScenario) => void;
  deleteScenario: (id: string) => void;

  loadDemoProfile: () => void;
  clearAllData: () => void;
  importJsonState: (json: string) => boolean;
}

const initialDemoLoans = createDemoLoans();
const initialSelectedIds = initialDemoLoans.map((l) => l.id);
const initialCharges = resolveChargesFromRegistry({
  loans: initialDemoLoans,
  selectedLoanIds: initialSelectedIds,
  existingLenderId: 'lichfl',
  proposedLenderId: 'bhfl',
  propertyState: 'karnataka',
  costScenario: 'illustrative',
  separateMortgageInstruments: false,
  registry: DEFAULT_CHARGES_REGISTRY,
});

export const useLoanStore = create<LoanStoreState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      activeModule: 'dashboard',
      sidebarCollapsed: false,
      chartGranularity: 'yearly',
      isDemoMode: true,

      loans: initialDemoLoans,
      selectedLoanIds: initialSelectedIds,
      offers: createDemoOffers(),
      charges: initialCharges,
      existingLenderId: 'lichfl',
      proposedLenderId: 'bhfl',
      propertyState: 'karnataka',
      costScenario: 'illustrative',
      separateMortgageInstruments: false,
      registryVersion: REGISTRY_VERSION,
      registryRecords: DEFAULT_CHARGES_REGISTRY,
      strategy: 'maintain_tenure_reduce_emi',
      customEmi: 65000,
      customTenureMonths: 180,
      discountRate: 7.5,
      feeMode: 'upfront',

      propertyLtv: DEMO_PROPERTY_LTV,
      affordability: DEMO_AFFORDABILITY,
      dueDiligence: createInitialDueDiligenceChecklist(),
      scenarios: [],

      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),
      setActiveModule: (activeModule) => set({ activeModule }),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setChartGranularity: (chartGranularity) => set({ chartGranularity }),

      addLoan: (loan) =>
        set((s) => ({
          loans: [...s.loans, loan],
          selectedLoanIds: [...s.selectedLoanIds, loan.id],
          isDemoMode: false,
        })),

      updateLoan: (id, patch) =>
        set((s) => ({
          loans: s.loans.map((l) => (l.id === id ? { ...l, ...patch } : l)),
        })),

      duplicateLoan: (id) =>
        set((s) => {
          const src = s.loans.find((l) => l.id === id);
          if (!src) return s;
          const copy: LoanProfile = {
            ...src,
            id: `loan-${Date.now()}`,
            name: `${src.name} (Copy)`,
            isDemo: false,
          };
          return {
            loans: [...s.loans, copy],
            selectedLoanIds: [...s.selectedLoanIds, copy.id],
          };
        }),

      archiveLoan: (id) =>
        set((s) => ({
          loans: s.loans.map((l) =>
            l.id === id ? { ...l, isArchived: !l.isArchived } : l
          ),
        })),

      removeLoan: (id) =>
        set((s) => ({
          loans: s.loans.filter((l) => l.id !== id),
          selectedLoanIds: s.selectedLoanIds.filter((x) => x !== id),
        })),

      toggleLoanSelection: (id) =>
        set((s) => ({
          selectedLoanIds: s.selectedLoanIds.includes(id)
            ? s.selectedLoanIds.filter((x) => x !== id)
            : [...s.selectedLoanIds, id],
        })),

      setSelectedLoanIds: (selectedLoanIds) => set({ selectedLoanIds }),

      updateOffer: (loanId, patch) =>
        set((s) => ({
          offers: {
            ...s.offers,
            [loanId]: {
              ...(s.offers[loanId] || {
                loanId,
                newLender: 'Proposed Lender',
                proposedRate: 8.0,
                proposedTenureMonths: 180,
                rateType: 'floating',
              }),
              ...patch,
            },
          },
        })),

      setStrategy: (strategy) => set({ strategy }),
      setCustomEmi: (customEmi) => set({ customEmi }),
      setCustomTenureMonths: (customTenureMonths) => set({ customTenureMonths }),
      setDiscountRate: (discountRate) => set({ discountRate }),
      setFeeMode: (feeMode) => set({ feeMode }),

      addCharge: (charge) => set((s) => ({ charges: [...s.charges, charge] })),
      updateCharge: (id, patch) =>
        set((s) => ({
          charges: s.charges.map((c) =>
            c.id === id ? { ...c, ...patch, userOverride: true } : c
          ),
        })),
      removeCharge: (id) =>
        set((s) => ({ charges: s.charges.filter((c) => c.id !== id) })),

      setAutoChargeContext: (patch) =>
        set((s) => {
          const next = {
            existingLenderId: patch.existingLenderId ?? s.existingLenderId,
            proposedLenderId: patch.proposedLenderId ?? s.proposedLenderId,
            propertyState: patch.propertyState ?? s.propertyState,
            costScenario: patch.costScenario ?? s.costScenario,
            separateMortgageInstruments:
              patch.separateMortgageInstruments ?? s.separateMortgageInstruments,
          };
          const resolved = resolveChargesFromRegistry({
            loans: s.loans,
            selectedLoanIds: s.selectedLoanIds,
            ...next,
            registry: s.registryRecords,
          });
          return { ...next, charges: resolved };
        }),

      refreshChargesFromRegistry: () =>
        set((s) => ({
          charges: resolveChargesFromRegistry({
            loans: s.loans,
            selectedLoanIds: s.selectedLoanIds,
            existingLenderId: s.existingLenderId,
            proposedLenderId: s.proposedLenderId,
            propertyState: s.propertyState,
            costScenario: s.costScenario,
            separateMortgageInstruments: s.separateMortgageInstruments,
            registry: s.registryRecords,
          }),
        })),

      updateRegistryRecord: (id, patch) =>
        set((s) => ({
          registryRecords: s.registryRecords.map((r) =>
            r.id === id
              ? { ...r, ...patch, lastVerifiedDate: new Date().toISOString().slice(0, 10) }
              : r
          ),
        })),

      resetRegistry: () =>
        set({
          registryVersion: REGISTRY_VERSION,
          registryRecords: DEFAULT_CHARGES_REGISTRY,
        }),

      updatePropertyLtv: (patch) =>
        set((s) => ({ propertyLtv: { ...s.propertyLtv, ...patch } })),
      updateAffordability: (patch) =>
        set((s) => ({ affordability: { ...s.affordability, ...patch } })),
      updateDueDiligence: (id, patch) =>
        set((s) => ({
          dueDiligence: s.dueDiligence.map((d) =>
            d.id === id ? { ...d, ...patch } : d
          ),
        })),

      saveScenario: (scenario) =>
        set((s) => ({ scenarios: [scenario, ...s.scenarios] })),
      deleteScenario: (id) =>
        set((s) => ({
          scenarios: s.scenarios.filter((sc) => sc.id !== id),
        })),

      loadDemoProfile: () => {
        const demoLoans = createDemoLoans();
        const demoIds = demoLoans.map((l) => l.id);
        set({
          isDemoMode: true,
          loans: demoLoans,
          selectedLoanIds: demoIds,
          offers: createDemoOffers(),
          existingLenderId: 'lichfl',
          proposedLenderId: 'bhfl',
          propertyState: 'karnataka',
          costScenario: 'illustrative',
          separateMortgageInstruments: false,
          charges: resolveChargesFromRegistry({
            loans: demoLoans,
            selectedLoanIds: demoIds,
            existingLenderId: 'lichfl',
            proposedLenderId: 'bhfl',
            propertyState: 'karnataka',
            costScenario: 'illustrative',
            separateMortgageInstruments: false,
            registry: DEFAULT_CHARGES_REGISTRY,
          }),
          propertyLtv: DEMO_PROPERTY_LTV,
          affordability: DEMO_AFFORDABILITY,
          dueDiligence: createInitialDueDiligenceChecklist(),
        });
      },

      clearAllData: () =>
        set({
          isDemoMode: false,
          loans: [],
          selectedLoanIds: [],
          offers: {},
          charges: [],
          scenarios: [],
          dueDiligence: createInitialDueDiligenceChecklist(),
        }),

      importJsonState: (jsonStr) => {
        try {
          const parsed = JSON.parse(jsonStr);
          if (!parsed || !Array.isArray(parsed.loans)) return false;
          set({
            loans: parsed.loans,
            selectedLoanIds:
              parsed.selectedLoanIds || parsed.loans.map((l: LoanProfile) => l.id),
            offers: parsed.offers || {},
            charges: parsed.charges || get().charges,
            propertyLtv: parsed.propertyLtv || get().propertyLtv,
            affordability: parsed.affordability || get().affordability,
            scenarios: parsed.scenarios || [],
            isDemoMode: Boolean(parsed.isDemoMode),
          });
          return true;
        } catch {
          return false;
        }
      },
    }),
    {
      name: 'loan-intelligence-storage-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        chartGranularity: state.chartGranularity,
        isDemoMode: state.isDemoMode,
        loans: state.loans,
        selectedLoanIds: state.selectedLoanIds,
        offers: state.offers,
        charges: state.charges,
        existingLenderId: state.existingLenderId,
        proposedLenderId: state.proposedLenderId,
        propertyState: state.propertyState,
        costScenario: state.costScenario,
        separateMortgageInstruments: state.separateMortgageInstruments,
        registryVersion: state.registryVersion,
        registryRecords: state.registryRecords,
        strategy: state.strategy,
        customEmi: state.customEmi,
        customTenureMonths: state.customTenureMonths,
        discountRate: state.discountRate,
        feeMode: state.feeMode,
        propertyLtv: state.propertyLtv,
        affordability: state.affordability,
        dueDiligence: state.dueDiligence,
        scenarios: state.scenarios,
      }),
    }
  )
);
