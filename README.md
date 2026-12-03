# Loan Intelligence — Refinancing & Debt Analytics Platform

A modern, local-first financial analytics web application built for Indian borrowers to understand existing debt, import loan statements from PDF, evaluate refinancing & balance-transfer offers with source-backed lender/state charges, and optimise repayments.

## Key Features

- **Overview Dashboard**: Real-time debt KPIs (outstanding principal, monthly EMI, weighted average rate, remaining interest, debt-free date, NPV savings), plain-English Debt Snapshot, rule-based insights, and interactive Recharts visualisations with synced **Monthly / Yearly** full-tenure toggles.
- **My Loans & Local PDF Statement Import**: Add, edit, duplicate, archive, or delete multiple loans with lender-statement overrides and reconciliation discrepancy warnings. Upload bank/HFC loan statement PDFs (`pdfjs-dist`, processed 100% locally in your browser) to auto-extract lender, account number, sanctioned amount, outstanding principal, ROI, EMI, and remaining tenure.
- **Refinance Studio**: Compare existing loans against balance-transfer offers across 8 strategies (maintain tenure, maintain EMI, custom EMI/tenure, consolidate selected, household EMI redirection, internal retention counteroffer) with NPV, simple payback, economic break-even, and rate-vs-tenure sensitivity heatmaps.
- **Intelligent Lender & State Charges Database (`v2026.12.1`)**:
  - Pre-configured source-backed schedules for **Bajaj Housing Finance (BHFL)**, **LIC Housing Finance (LICHFL)**, and **Karnataka** statutory charges (MODT stamp duty, mortgage registration, CERSAI, scanning).
  - Automatic selection across 3 cost scenarios (**Low-Cost with Waivers**, **Illustrative Negotiated**, **Published-Ceiling Stress**).
  - Scope-based de-duplication (`per_property`, `per_mortgage_instrument`, `per_loan_account`) and GST exemption on statutory stamp duty/registration.
  - Inline **Registry Admin** to inspect sources, verification statuses, and update schedules without touching the calculation engine.
- **Universal Loan Calculator**: Solve for EMI, eligible principal, required tenure, or implied interest rate (reducing-balance & flat-rate), with upfront fees, moratoriums, APR, and Indian FY summaries.
- **Debt Consolidation, Prepayment & Risk Modules**:
  - **Debt Consolidation Simulator**: Collateral-conversion warnings and per-loan incremental benefit checks.
  - **Prepayment Simulator**: Lump-sum, monthly, quarterly, annual, and EMI step-up simulations with Debt Avalanche / Snowball priority ordering.
  - **Interest Rate Stress Test**: +/- 5% rate shocks, delayed resets, and negative amortisation detection.
  - **Property & LTV Calculator** and **Affordability (FOIR & Emergency Fund) Calculator**.
- **Amortisation, Due Diligence, Scenarios & Exports**:
  - Full monthly & Indian FY amortisation schedules with final-EMI rounding adjustment.
  - 21-item contractual due diligence checklist.
  - Export executive reports and schedules to **PDF**, **Excel (`.xlsx`)**, **CSV**, **Print**, or **JSON** backup.

## Tech Stack

- **Framework**: Next.js 16 (App Router) + TypeScript
- **Styling & UI**: Tailwind CSS v4, Lucide Icons, Framer Motion
- **Charts**: Recharts
- **State & Validation**: Zustand (`localStorage` persistence), Zod
- **Financial Math**: `Decimal.js` (precision-sensitive independent engine in `src/lib/finance/`)
- **PDF & Exports**: `pdfjs-dist`, `jspdf`, `jspdf-autotable`, `xlsx`
- **Testing**: Vitest

## Project Structure

```text
src/
├── app/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── layout/AppShell.tsx
│   ├── modules/              # 16 interactive feature modules
│   └── ui/primitives.tsx     # Reusable cards, inputs, KPIs, tooltips
├── lib/
│   ├── finance/              # Framework-independent calculation engine
│   │   ├── core.ts           # EMI, APR, NPV, amortisation, solvers
│   │   ├── fees.ts           # Fee & GST calculation engine
│   │   ├── chargesRegistry.ts# Versioned lender & state charges DB
│   │   ├── refinancing.ts    # 8-strategy refinancing engine
│   │   ├── simulators.ts     # Prepayment, stress test, LTV, affordability
│   │   ├── pdfStatementParser.ts
│   │   ├── demoData.ts       # Preloaded unverified demo profile
│   │   └── __tests__/        # Vitest unit tests
│   └── pdfExtract.ts         # Client-side pdfjs-dist text extractor
└── store/
    └── useLoanStore.ts       # LocalStorage-persisted Zustand store
```

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Run unit tests
npm test

# Typecheck and build for production
npx tsc --noEmit
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Privacy & Data Storage

- **100% Local-Only**: All loan profiles, PDF statement parsing, lender offers, charges, and saved scenarios stay strictly on your device in `localStorage`.
- **No Account Required**: No sign-up, no cloud database, and no financial data transmitted to external servers or analytics.
- Use **Start Empty** in the top bar or **Delete All Local Data** in **Settings & Privacy** at any time to clear your browser storage.
