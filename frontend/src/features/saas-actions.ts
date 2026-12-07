/**
 * SaaS provider lifecycle actions (PRD §7 & §10.6): register → verify →
 * trial / activate → renew / upgrade / downgrade → suspend / reactivate → cancel.
 */
import { addDays, addMonths, format, parseISO } from 'date-fns'
import { TODAY, nowISO } from '@/lib/format'
import { db } from '@/lib/mock/db'
import { ONBOARDING_STEPS } from '@/lib/mock/seed-provider'
import type { Plan, SaasCustomer, Subscription, SubscriptionEvent } from '@/lib/types'
import { guessTemplateId, provisionWorkspace } from './workspace-provisioning'

const d = (x: Date) => format(x, 'yyyy-MM-dd')

function log(actor: string, action: string, entity: string) {
  db.insert('auditLogs', { actor, action, entity, at: nowISO() })
}

function event(sub: Subscription, type: SubscriptionEvent['type'], extra: Partial<SubscriptionEvent> = {}) {
  db.insert('subscriptionEvents', { subscriptionId: sub.id, customerId: sub.customerId, type, toPlanId: sub.planId, date: TODAY, ...extra })
}

function ensureTenant(c: SaasCustomer, planId: string, templateId?: string, actor = 'System') {
  const existing = db.list('tenants').find((t) => t.customerId === c.id)
  const plan = db.list('plans').find((p) => p.id === planId) as Plan
  if (existing) {
    db.update('tenants', existing.id, { status: 'Active', planId, enabledModuleIds: plan.moduleIds })
    // a workspace that was never configured gets its template + first admin now
    if (!db.listAll('workspaceSettings').some((s) => s.tenantId === existing.id)) provisionWorkspace(existing.id, templateId ?? guessTemplateId(c.industry), actor)
    return existing.id
  }
  const slug = c.companyName.toLowerCase().replace(/^(pt|cv)\s+/, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
  const t = db.insert('tenants', { id: `t-${c.id}`, customerId: c.id, name: c.companyName, slug, adminName: c.primaryContact, adminEmail: c.email, planId, activeUsers: 1, enabledModuleIds: plan.moduleIds, activatedAt: TODAY, status: 'Active', dataRegion: 'ap-southeast-3 (Jakarta)' })
  if (!db.list('onboardings').some((o) => o.customerId === c.id))
    db.insert('onboardings', { customerId: c.id, tenantId: t.id, owner: 'Nina Lestari', startedAt: TODAY, targetGoLive: d(addDays(parseISO(TODAY), 21)), steps: ONBOARDING_STEPS.map((s, i) => ({ ...s, done: i < 4, doneAt: i < 4 ? TODAY : undefined })) })
  // configure the workspace from the industry template and create the first Workspace Admin
  provisionWorkspace(t.id, templateId ?? guessTemplateId(c.industry), actor)
  return t.id
}

function issueInvoice(sub: Subscription, plan: Plan) {
  const months = sub.billingCycle === 'Monthly' ? 1 : 12
  const amount = sub.billingCycle === 'Monthly' ? plan.monthlyPrice : plan.annualPrice
  const discount = Math.round((amount * sub.discount) / 100)
  const n = db.list('saasInvoices').length + 1
  db.insert('saasInvoices', {
    number: `COS-INV-${TODAY.slice(2, 4)}${TODAY.slice(5, 7)}-${String(n).padStart(4, '0')}`,
    customerId: sub.customerId,
    subscriptionId: sub.id,
    type: 'Subscription',
    description: `${plan.name} plan — ${sub.billingCycle.toLowerCase()} subscription`,
    period: `${TODAY} – ${d(addDays(addMonths(parseISO(TODAY), months), -1))}`,
    issueDate: TODAY,
    dueDate: d(addDays(parseISO(TODAY), 14)),
    amount,
    discount,
    tax: Math.round((amount - discount) * 0.11),
    status: 'Issued',
  })
}

export const saasActions = {
  register(c: SaasCustomer, actor: string) {
    db.update('saasCustomers', c.id, { status: 'Registered' })
    log(actor, 'Registered customer', c.companyName)
  },
  verify(c: SaasCustomer, actor: string) {
    db.update('saasCustomers', c.id, { verified: true })
    const ob = db.list('onboardings').find((o) => o.customerId === c.id)
    if (ob) db.update('onboardings', ob.id, { steps: ob.steps.map((s, i) => (i <= 1 ? { ...s, done: true, doneAt: s.doneAt ?? TODAY } : s)) })
    log(actor, 'Verified customer', c.companyName)
  },
  startTrial(c: SaasCustomer, planId: string, actor: string, templateId?: string) {
    const plan = db.list('plans').find((p) => p.id === planId)!
    const tenantId = ensureTenant(c, planId, templateId, actor)
    const sub = db.insert('subscriptions', { customerId: c.id, tenantId, planId, billingCycle: 'Monthly', startDate: TODAY, renewalDate: d(addDays(parseISO(TODAY), 14)), amount: plan.monthlyPrice, discount: 0, status: 'Trial', paymentStatus: 'N/A', trialEndsAt: d(addDays(parseISO(TODAY), 14)) })
    event(sub, 'Trial Started')
    db.update('saasCustomers', c.id, { status: 'Trial', verified: true })
    log(actor, 'Started trial', c.companyName)
  },
  activate(c: SaasCustomer, input: { planId: string; billingCycle: 'Monthly' | 'Annual'; discount: number; templateId?: string }, actor: string) {
    const plan = db.list('plans').find((p) => p.id === input.planId)!
    const tenantId = ensureTenant(c, input.planId, input.templateId, actor)
    const existing = db.list('subscriptions').find((s) => s.customerId === c.id && s.status !== 'Cancelled')
    const renewal = d(addMonths(parseISO(TODAY), input.billingCycle === 'Monthly' ? 1 : 12))
    const patch = { planId: input.planId, billingCycle: input.billingCycle, discount: input.discount, amount: input.billingCycle === 'Monthly' ? plan.monthlyPrice : plan.annualPrice, status: 'Active' as const, paymentStatus: 'Unpaid' as const, renewalDate: renewal, trialEndsAt: undefined }
    const sub = existing ? db.update('subscriptions', existing.id, { ...patch, startDate: existing.status === 'Trial' ? TODAY : existing.startDate })! : db.insert('subscriptions', { ...patch, customerId: c.id, tenantId, startDate: TODAY })
    event(sub, 'Activated')
    issueInvoice(sub, plan)
    db.update('saasCustomers', c.id, { status: 'Active', verified: true })
    log(actor, 'Activated subscription', c.companyName)
  },
  changePlan(sub: Subscription, toPlanId: string, actor: string) {
    const from = db.list('plans').find((p) => p.id === sub.planId)!
    const to = db.list('plans').find((p) => p.id === toPlanId)!
    const type = to.monthlyPrice >= from.monthlyPrice ? 'Upgrade' : 'Downgrade'
    db.update('subscriptions', sub.id, { planId: toPlanId, amount: sub.billingCycle === 'Monthly' ? to.monthlyPrice : to.annualPrice })
    const t = db.list('tenants').find((x) => x.id === sub.tenantId)
    if (t) db.update('tenants', t.id, { planId: toPlanId, enabledModuleIds: to.moduleIds })
    event(sub, type, { fromPlanId: from.id, toPlanId })
    log(actor, `${type} ${from.name} → ${to.name}`, db.list('saasCustomers').find((c) => c.id === sub.customerId)?.companyName ?? '')
  },
  renew(sub: Subscription, actor: string) {
    const plan = db.list('plans').find((p) => p.id === sub.planId)!
    const next = d(addMonths(parseISO(sub.renewalDate), sub.billingCycle === 'Monthly' ? 1 : 12))
    db.update('subscriptions', sub.id, { renewalDate: next })
    event(sub, 'Renewal')
    issueInvoice(sub, plan)
    log(actor, 'Renewed subscription', db.list('saasCustomers').find((c) => c.id === sub.customerId)?.companyName ?? '')
  },
  suspend(sub: Subscription, actor: string, note = 'Payment overdue') {
    db.update('subscriptions', sub.id, { status: 'Suspended', paymentStatus: 'Overdue' })
    const t = db.list('tenants').find((x) => x.id === sub.tenantId)
    if (t) db.update('tenants', t.id, { status: 'Suspended' })
    db.update('saasCustomers', sub.customerId, { status: 'Suspended' })
    event(sub, 'Suspension', { note })
    log(actor, 'Suspended subscription', db.list('saasCustomers').find((c) => c.id === sub.customerId)?.companyName ?? '')
  },
  reactivate(sub: Subscription, actor: string) {
    db.update('subscriptions', sub.id, { status: 'Active', paymentStatus: 'Paid' })
    const t = db.list('tenants').find((x) => x.id === sub.tenantId)
    if (t) db.update('tenants', t.id, { status: 'Active' })
    db.update('saasCustomers', sub.customerId, { status: 'Active' })
    event(sub, 'Reactivation')
    log(actor, 'Reactivated subscription', db.list('saasCustomers').find((c) => c.id === sub.customerId)?.companyName ?? '')
  },
  cancel(sub: Subscription, actor: string, note = 'Customer cancellation') {
    db.update('subscriptions', sub.id, { status: 'Cancelled', endDate: TODAY, paymentStatus: 'N/A' })
    const t = db.list('tenants').find((x) => x.id === sub.tenantId)
    if (t) db.update('tenants', t.id, { status: 'Deactivated' })
    db.update('saasCustomers', sub.customerId, { status: 'Cancelled' })
    event(sub, 'Cancellation', { note })
    log(actor, 'Cancelled subscription', db.list('saasCustomers').find((c) => c.id === sub.customerId)?.companyName ?? '')
  },
}
