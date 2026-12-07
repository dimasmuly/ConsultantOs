/**
 * In-memory mock database (persisted to localStorage) that stands in for the
 * Go API. Every collection maps 1:1 to a table in the ERD mapping.
 * Tenant-scoped collections carry `tenantId`; reads are filtered by the
 * active tenant to emulate PostgreSQL Row-Level Security.
 */
import * as P from './seed-provider'
import * as W from './seed-workspace'
import * as G from './seed-property'
import { industryTemplates } from './seed-templates'

function seed() {
  return structuredClone({
    // SaaS provider
    saasModules: P.saasModules,
    plans: P.plans,
    industryTemplates,
    saasCustomers: P.saasCustomers,
    tenants: P.tenants,
    subscriptions: P.subscriptions,
    subscriptionEvents: P.subscriptionEvents,
    saasInvoices: P.saasInvoices,
    saasPayments: P.saasPayments,
    saasOpportunities: P.saasOpportunities,
    onboardings: P.onboardings,
    supportTickets: P.supportTickets,
    customerHealth: P.customerHealth,
    platformUsers: P.platformUsers,
    marketingSpend: P.marketingSpend,
    // People
    departments: [...W.departments, ...G.departments],
    positions: [...W.positions, ...G.positions],
    employees: [...W.employees, ...G.employees],
    competencies: [...W.competencies, ...G.competencies],
    employeeCompetencies: [...W.employeeCompetencies, ...G.employeeCompetencies],
    kpiDefinitions: [...W.kpiDefinitions, ...G.kpiDefinitions],
    positionKpis: [...W.positionKpis, ...G.positionKpis],
    evaluationPeriods: [...W.evaluationPeriods, ...G.evaluationPeriods],
    evaluations: [...W.evaluations, ...G.evaluations],
    objectives: [...W.objectives, ...G.objectives],
    trainings: [...W.trainings, ...G.trainings],
    // Project
    clients: W.clients,
    contracts: W.contracts,
    projects: [...W.projects, ...G.projects],
    phases: [...W.phases, ...G.phases],
    milestones: [...W.milestones, ...G.milestones],
    tasks: [...W.tasks, ...G.tasks],
    projectMembers: [...W.projectMembers, ...G.projectMembers],
    resourceRequests: W.resourceRequests,
    timesheets: W.timesheets,
    deliverables: W.deliverables,
    communications: W.communications,
    risksIssues: [...W.risksIssues, ...G.risksIssues],
    changeRequests: [...W.changeRequests, ...G.changeRequests],
    // Business
    costCategories: [...W.costCategories, ...G.costCategories],
    budgets: [...W.budgets, ...G.budgets],
    expenses: [...W.expenses, ...G.expenses],
    invoices: W.invoices,
    payments: W.payments,
    revenueRecognitions: W.revenueRecognitions,
    overheadPools: W.overheadPools,
    bdLeads: W.bdLeads,
    proposals: W.proposals,
    // Platform
    approvals: [...W.approvals, ...G.approvals],
    workspaceUsers: [...W.workspaceUsers, ...G.workspaceUsers],
    workspaceSettings: [...W.workspaceSettings, ...G.workspaceSettings],
    auditLogs: [...W.auditLogs, ...G.auditLogs],
  })
}

export type DB = ReturnType<typeof seed>
export type CollectionName = keyof DB
export type Row<K extends CollectionName> = DB[K][number]

// v2: adds the property-developer demo tenant
const STORAGE_KEY = 'consultingos-demo-db-v2'

function load(): DB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DB>
      const fresh = seed()
      // merge so newly added collections still appear after upgrades
      return { ...fresh, ...parsed } as DB
    }
  } catch {
    /* storage unavailable */
  }
  return seed()
}

let data: DB = load()
let currentTenantId: string | null = null

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    /* ignore quota / private mode */
  }
}

export function setCurrentTenant(tenantId: string | null) {
  currentTenantId = tenantId
}

export function getCurrentTenant() {
  return currentTenantId
}

function scoped<T>(rows: T[]): T[] {
  // always return a new array: rows are mutated in place, and React Query would treat the
  // same array reference as "unchanged" and skip re-rendering after a mutation
  if (!currentTenantId) return rows.slice()
  return rows.filter((r) => {
    const t = (r as { tenantId?: string }).tenantId
    return t === undefined || t === currentTenantId
  })
}

function newId(k: string) {
  return `${k.slice(0, 3)}-${Math.random().toString(36).slice(2, 9)}`
}

export const db = {
  list<K extends CollectionName>(k: K): Row<K>[] {
    return scoped(data[k] as Row<K>[])
  },
  /** Unscoped read — provider-side aggregate use only. */
  listAll<K extends CollectionName>(k: K): Row<K>[] {
    return data[k] as Row<K>[]
  },
  get<K extends CollectionName>(k: K, id: string): Row<K> | undefined {
    return this.list(k).find((r) => (r as { id: string }).id === id)
  },
  insert<K extends CollectionName>(k: K, row: Partial<Row<K>>): Row<K> {
    const rec = { id: newId(k), ...row } as Row<K> & { tenantId?: string }
    const sample = (data[k] as unknown[])[0] as { tenantId?: string } | undefined
    if (currentTenantId && sample && 'tenantId' in sample && !rec.tenantId) rec.tenantId = currentTenantId
    ;(data[k] as Row<K>[]).unshift(rec)
    persist()
    return rec
  },
  update<K extends CollectionName>(k: K, id: string, patch: Partial<Row<K>>): Row<K> | undefined {
    const rows = data[k] as Row<K>[]
    const idx = rows.findIndex((r) => (r as { id: string }).id === id)
    if (idx < 0) return undefined
    rows[idx] = { ...rows[idx], ...patch }
    persist()
    return rows[idx]
  },
  remove<K extends CollectionName>(k: K, id: string) {
    const rows = data[k] as Row<K>[]
    const idx = rows.findIndex((r) => (r as { id: string }).id === id)
    if (idx >= 0) rows.splice(idx, 1)
    persist()
  },
  reset() {
    data = seed()
    persist()
  },
}
