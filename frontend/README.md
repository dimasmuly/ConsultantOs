# ConsultingOS — Frontend

**Live demo:** https://dimasmuly.github.io/ConsultantOs/

Frontend for ConsultingOS (BPRD v2.0): a B2B multi-tenant SaaS for consulting companies.
It covers both business environments:

- **SaaS Provider Management** (`/provider/*`): customers, tenants, onboarding, subscriptions, plans & pricing, billing, payments, B2B sales CRM, customer success, support, SaaS analytics, administration.
- **Customer Business Workspace** (`/app/*`): People Performance, Project Performance, Business Performance, approvals, settings.

The app currently runs on a **mock API** (an in-memory store persisted to `localStorage`) whose collections follow the ERD mapping 1:1, so the Go backend can replace it later without changing the pages.

## Running

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsr generate → tsc → vite build
npm run typecheck
```

On the login page, pick an area (Customer Workspace / SaaS Provider) and a demo role.
You can also switch roles from the **Role** dropdown in the header to see role-based access.
Use **Reset demo data** in the user menu (bottom left) to return to the initial data.

## Stack

React 19 · TypeScript · Vite · TanStack Router (file-based) · TanStack Query · TanStack Table ·
React Hook Form + Zod · Tailwind CSS v4 · shadcn/ui (Radix) · Recharts · date-fns.

## Structure

```
src/
├── routes/                 # file-based routing (TanStack Router)
│   ├── login.tsx
│   ├── app/                # Customer Workspace
│   │   ├── index.tsx       # Executive Dashboard
│   │   ├── me.tsx          # My Work (tasks, timesheet, my KPI)
│   │   ├── approvals.tsx   # approval inbox (approval engine)
│   │   ├── people/         # employees, organization, positions/JD, KPI, OKR, evaluations, competencies, training, workload, reports
│   │   ├── projects/       # portfolio, detail, clients, contracts, resources, timesheets, deliverables, communications, risks, CRs, reports
│   │   ├── finance/        # overview, revenue, budgets (versioned), expenses, costs, labor, invoices, payments, AR, profitability, overhead, BD, reports
│   │   └── settings/       # company, users & roles, policies, subscription & billing, support
│   └── provider/           # SaaS Provider console
├── components/
│   ├── ui/                 # shadcn/ui
│   ├── common/             # DataTable, FormDialog, CrudTable, StatusBadge, approval panel, charts
│   └── layout/             # AppShell + role-based navigation
├── features/               # shared modules (project sub-modules, SaaS actions)
└── lib/
    ├── types.ts            # domain types (mirror the ERD)
    ├── api.ts              # useList / useMutations hooks → replace with the orval client
    ├── calc.ts             # business formulas (profitability, AR aging, utilization, KPI score, MRR/ARR/churn)
    ├── workflows.ts        # approval engine (PRD §10)
    ├── session.tsx         # demo session + role
    └── mock/               # mock DB + seed data (PT Alpha Consulting, 20 SaaS customers)
```

## Connecting to the Go backend

1. Write `api/openapi.yaml` and generate the server stubs with `oapi-codegen`.
2. Generate the TypeScript client and React Query hooks with `orval`.
3. Replace the bodies of `useList` / `useMutations` in `src/lib/api.ts`, plus the direct `db.*` calls in `lib/workflows.ts` and `features/saas-actions.ts`, with API calls. Business logic such as approvals, invoice status, and SaaS lifecycle moves to the backend.
4. Tenant isolation: the mock emulates RLS by filtering on `tenantId`; on the backend use `SET LOCAL app.tenant_id` + PostgreSQL RLS.

## Deployment

Every push to `main` builds and deploys the app to GitHub Pages via `.github/workflows/deploy.yml`
(served at `https://<user>.github.io/<repo>/`). The base path is passed to Vite as `BASE_PATH`; `404.html`
is a copy of `index.html` so deep links work. One-time setup: repo **Settings → Pages → Source: GitHub Actions**.
