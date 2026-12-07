import { addMonths, format, parseISO } from 'date-fns'
import { TODAY, daysBetween, sum } from './format'
import type {
  Budget,
  Contract,
  CostCategory,
  Employee,
  Evaluation,
  Expense,
  Invoice,
  OverheadPool,
  Payment,
  Plan,
  Project,
  ProjectMember,
  RevenueRecognition,
  SaasCustomer,
  Subscription,
  SubscriptionEvent,
  TimesheetEntry,
  WorkspaceSettings,
} from './types'

/* ───────────── Invoices & receivables ───────────── */

export const invoiceSubtotal = (inv: Invoice) => sum(inv.items, (i) => i.amount)
export const invoiceTax = (inv: Invoice) => (invoiceSubtotal(inv) * inv.taxRate) / 100
export const invoiceTotal = (inv: Invoice) => invoiceSubtotal(inv) + invoiceTax(inv)

export function invoicePaid(inv: Invoice, payments: Payment[]) {
  return sum(payments.filter((p) => p.invoiceId === inv.id), (p) => p.amount)
}

export function invoiceOutstanding(inv: Invoice, payments: Payment[]) {
  if (inv.status === 'Cancelled' || inv.status === 'Draft' || inv.status === 'Pending Approval') return 0
  return Math.max(0, invoiceTotal(inv) - invoicePaid(inv, payments))
}

/** Status shown in UI: an issued invoice past due date with balance = Overdue. */
export function invoiceDisplayStatus(inv: Invoice, payments: Payment[]): Invoice['status'] {
  const out = invoiceOutstanding(inv, payments)
  if (['Sent', 'Partially Paid', 'Approved', 'Overdue'].includes(inv.status)) {
    if (out <= 0.5 && invoicePaid(inv, payments) > 0) return 'Paid'
    if (inv.dueDate < TODAY && out > 0) return 'Overdue'
    if (invoicePaid(inv, payments) > 0) return 'Partially Paid'
  }
  return inv.status
}

export function agingBucket(dueDate: string): string {
  const days = daysBetween(dueDate, TODAY)
  if (days <= 0) return 'Current'
  if (days <= 30) return '1–30 days'
  if (days <= 60) return '31–60 days'
  if (days <= 90) return '61–90 days'
  return '> 90 days'
}
export const AGING_BUCKETS = ['Current', '1–30 days', '31–60 days', '61–90 days', '> 90 days']

/* ───────────── Costs & profitability ───────────── */

export const budgetTotal = (b: Budget | undefined) => (b ? sum(b.lines, (l) => l.amount) : 0)

export function activeBudget(projectId: string, budgets: Budget[]) {
  return budgets.find((b) => b.projectId === projectId && b.isActive)
}

const COUNTED_EXPENSE: Expense['status'][] = ['Approved', 'Paid']
export const isCountedExpense = (e: Expense) => COUNTED_EXPENSE.includes(e.status)

export function laborCostOf(entries: TimesheetEntry[], employees: Map<string, Employee>) {
  return sum(entries.filter((t) => t.status === 'Approved'), (t) => t.hours * (employees.get(t.employeeId)?.hourlyCostRate ?? 0))
}

export interface FinanceCtx {
  projects: Project[]
  contracts: Contract[]
  budgets: Budget[]
  expenses: Expense[]
  timesheets: TimesheetEntry[]
  employees: Employee[]
  invoices: Invoice[]
  payments: Payment[]
  revenue: RevenueRecognition[]
  overheadPools?: OverheadPool[]
  members?: ProjectMember[]
  /** used to find the workspace's labor category (code LAB) */
  costCategories?: CostCategory[]
}

export interface ProjectFinancials {
  project: Project
  contractValue: number
  budget: number
  labor: number
  expenses: number
  directCost: number
  recognized: number
  invoiced: number
  collected: number
  outstanding: number
  grossProfit: number
  grossMargin: number
  budgetUtilization: number
  budgetVariance: number
  overhead: number
  contribution: number
  costByCategory: Record<string, number>
  approvedHours: number
}

export function projectFinancials(project: Project, ctx: FinanceCtx): ProjectFinancials {
  const emp = new Map(ctx.employees.map((e) => [e.id, e]))
  const contract = ctx.contracts.find((c) => c.id === project.contractId)
  const budget = budgetTotal(activeBudget(project.id, ctx.budgets))
  const ts = ctx.timesheets.filter((t) => t.projectId === project.id)
  const labor = laborCostOf(ts, emp)
  const exps = ctx.expenses.filter((e) => e.projectId === project.id && isCountedExpense(e))
  const expenses = sum(exps, (e) => e.amount)
  const laborCategory = ctx.costCategories?.find((c) => c.code === 'LAB')?.id ?? 'cc1'
  const costByCategory: Record<string, number> = { [laborCategory]: labor }
  for (const e of exps) costByCategory[e.categoryId] = (costByCategory[e.categoryId] ?? 0) + e.amount
  const invs = ctx.invoices.filter((i) => i.projectId === project.id && !['Draft', 'Pending Approval', 'Cancelled'].includes(i.status))
  const invoiced = sum(invs, invoiceSubtotal)
  const collected = sum(invs, (i) => invoicePaid(i, ctx.payments) / (1 + i.taxRate / 100))
  const outstanding = sum(invs, (i) => invoiceOutstanding(i, ctx.payments))
  const recognized = sum(ctx.revenue.filter((r) => r.projectId === project.id), (r) => r.amount)
  const directCost = labor + expenses
  const grossProfit = recognized - directCost
  const overhead = ctx.overheadPools && ctx.members ? overheadForProject(project.id, ctx) : 0
  return {
    project,
    contractValue: contract?.value ?? 0,
    budget,
    labor,
    expenses,
    directCost,
    recognized,
    invoiced,
    collected,
    outstanding,
    grossProfit,
    grossMargin: recognized ? (grossProfit / recognized) * 100 : 0,
    budgetUtilization: budget ? (directCost / budget) * 100 : 0,
    budgetVariance: budget - directCost,
    overhead,
    contribution: grossProfit - overhead,
    costByCategory,
    approvedHours: sum(ts.filter((t) => t.status === 'Approved'), (t) => t.hours),
  }
}

/* ───────────── Overhead allocation ───────────── */

export function allocateOverhead(pool: OverheadPool, ctx: FinanceCtx): { projectId: string; basis: number; amount: number }[] {
  const active = ctx.projects.filter((p) => p.startDate.slice(0, 7) <= pool.period && p.endDate.slice(0, 7) >= pool.period && !['Draft', 'Proposed', 'Cancelled'].includes(p.status))
  const emp = new Map(ctx.employees.map((e) => [e.id, e]))
  const basisOf = (p: Project): number => {
    switch (pool.method) {
      case 'Working Hours':
        return sum(ctx.timesheets.filter((t) => t.projectId === p.id && t.date.startsWith(pool.period) && t.status !== 'Rejected'), (t) => t.hours)
      case 'Headcount':
        return (ctx.members ?? []).filter((m) => m.projectId === p.id && m.allocation > 0).length
      case 'Project Value':
        return ctx.contracts.find((c) => c.id === p.contractId)?.value ?? 0
      case 'Direct Cost':
        return (
          laborCostOf(ctx.timesheets.filter((t) => t.projectId === p.id && t.date.startsWith(pool.period)), emp) +
          sum(ctx.expenses.filter((e) => e.projectId === p.id && e.date.startsWith(pool.period) && isCountedExpense(e)), (e) => e.amount)
        )
      default:
        return 1
    }
  }
  const rows = active.map((p) => ({ projectId: p.id, basis: basisOf(p) })).filter((r) => r.basis > 0)
  const total = sum(rows, (r) => r.basis)
  return rows.map((r) => ({ ...r, amount: total ? (pool.amount * r.basis) / total : 0 }))
}

function overheadForProject(projectId: string, ctx: FinanceCtx) {
  return sum(
    (ctx.overheadPools ?? []).filter((p) => p.status === 'Allocated'),
    (pool) => allocateOverhead(pool, ctx).find((a) => a.projectId === projectId)?.amount ?? 0,
  )
}

/* ───────────── Resource utilization ───────────── */

export function currentAllocation(employeeId: string, members: ProjectMember[], projects: Project[], on = TODAY) {
  const activeStatuses = ['Approved', 'Planning', 'In Progress', 'Under Review']
  return sum(
    members.filter((m) => {
      const p = projects.find((x) => x.id === m.projectId)
      return m.employeeId === employeeId && m.startDate <= on && m.endDate >= on && p && activeStatuses.includes(p.status)
    }),
    (m) => m.allocation,
  )
}

export function allocationStatus(pct: number, s?: Pick<WorkspaceSettings, 'allocationAvailableMax' | 'allocationOptimalMax'>) {
  const avail = s?.allocationAvailableMax ?? 79
  const opt = s?.allocationOptimalMax ?? 100
  if (pct > opt) return 'Overallocated'
  if (pct > avail) return 'Optimal'
  return 'Available'
}

/* ───────────── KPI evaluation ───────────── */

export function evaluationScore(ev: Evaluation, which: 'self' | 'manager' = 'manager') {
  const items = ev.items
  if (!items.length) return undefined
  const key = which === 'self' ? 'selfScore' : 'managerScore'
  if (items.some((i) => i[key] === undefined)) return undefined
  return Math.round((sum(items, (i) => i.weight * (i[key] ?? 0)) / sum(items, (i) => i.weight)) * 100) / 100
}

export function ratingLabel(score: number | undefined) {
  if (score === undefined) return '—'
  if (score >= 4.5) return 'Outstanding'
  if (score >= 3.5) return 'Exceeds Expectations'
  if (score >= 2.5) return 'Meets Expectations'
  if (score >= 1.5) return 'Needs Improvement'
  return 'Unsatisfactory'
}

/* ───────────── SaaS metrics ───────────── */

export function monthlyValue(sub: Subscription, plan: Plan | undefined) {
  if (!plan) return 0
  const gross = sub.billingCycle === 'Annual' ? plan.annualPrice / 12 : plan.monthlyPrice
  return gross * (1 - sub.discount / 100)
}

/** Plan in effect for a subscription on a given date, honoring upgrade/downgrade events. */
export function planAt(sub: Subscription, date: string, events: SubscriptionEvent[]) {
  const changes = events
    .filter((e) => e.subscriptionId === sub.id && (e.type === 'Upgrade' || e.type === 'Downgrade'))
    .sort((a, b) => a.date.localeCompare(b.date))
  let plan = changes.length ? changes[0].fromPlanId ?? sub.planId : sub.planId
  for (const c of changes) if (c.date <= date) plan = c.toPlanId ?? plan
  return plan
}

function isActiveOn(sub: Subscription, date: string, events: SubscriptionEvent[]) {
  if (sub.status === 'Trial') return false
  if (sub.startDate > date) return false
  if (sub.endDate && sub.endDate < date) return false
  const suspension = events.find((e) => e.subscriptionId === sub.id && e.type === 'Suspension')
  if (suspension && suspension.date <= date && sub.status === 'Suspended') return false
  return true
}

export function mrrOn(date: string, subs: Subscription[], plans: Plan[], events: SubscriptionEvent[]) {
  return sum(
    subs.filter((s) => isActiveOn(s, date, events)),
    (s) => monthlyValue(s, plans.find((p) => p.id === planAt(s, date, events))),
  )
}

export function mrrSeries(months: number, subs: Subscription[], plans: Plan[], events: SubscriptionEvent[]) {
  const out: { month: string; mrr: number; customers: number }[] = []
  const end = parseISO(`${TODAY.slice(0, 7)}-01`)
  for (let i = months - 1; i >= 0; i--) {
    const m = addMonths(end, -i)
    const eom = format(addMonths(m, 1), 'yyyy-MM-dd')
    const date = eom > TODAY ? TODAY : format(addMonths(m, 1).getTime() - 86400000, 'yyyy-MM-dd')
    out.push({
      month: format(m, 'MMM yy'),
      mrr: mrrOn(date, subs, plans, events),
      customers: subs.filter((s) => isActiveOn(s, date, events)).length,
    })
  }
  return out
}

export function saasKpis(customers: SaasCustomer[], subs: Subscription[], plans: Plan[], events: SubscriptionEvent[], marketing: { month: string; amount: number }[]) {
  const mrr = mrrOn(TODAY, subs, plans, events)
  const activeSubs = subs.filter((s) => isActiveOn(s, TODAY, events))
  const startOfYear = '2026-01-01'
  const paying = activeSubs.length
  const churned = subs.filter((s) => s.status === 'Cancelled' || s.status === 'Suspended').length
  const everPaying = subs.filter((s) => s.status !== 'Trial').length
  const trialsStarted = events.filter((e) => e.type === 'Trial Started').length + 6 // historical trials that converted
  const trialsConverted = 6
  const churnRate = everPaying ? (churned / everPaying) * 100 : 0
  const monthlyChurn = churnRate / 11
  const arpa = paying ? mrr / paying : 0
  const newCustomers = subs.filter((s) => s.startDate >= startOfYear && s.status !== 'Trial').length
  const marketingTotal = sum(marketing, (m) => m.amount)
  const cac = newCustomers ? marketingTotal / newCustomers : 0
  const ltv = monthlyChurn ? arpa / (monthlyChurn / 100) : 0
  return {
    totalCustomers: customers.length,
    activeTenants: activeSubs.length,
    activeSubscriptions: paying,
    trials: subs.filter((s) => s.status === 'Trial').length,
    trialConversion: (trialsConverted / trialsStarted) * 100,
    mrr,
    arr: mrr * 12,
    churnRate,
    monthlyChurn,
    retentionRate: 100 - churnRate,
    arpa,
    cac,
    ltv,
    newCustomers,
  }
}
