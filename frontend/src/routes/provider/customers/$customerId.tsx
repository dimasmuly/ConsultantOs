import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { BadgeCheck, Ban, PauseCircle, PlayCircle, Rocket, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { FormDialog } from '@/components/common/form-dialog'
import { DetailList, EmptyState, Meter, PageHeader, Section, StatCard, StatGrid, WorkflowSteps } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { invoiceTotalSaas, useSaas } from '@/features/saas'
import { saasActions } from '@/features/saas-actions'
import { useInvalidate, useList } from '@/lib/api'
import { guessTemplateId } from '@/features/workspace-provisioning'
import type { FieldConfig } from '@/components/common/form-dialog'
import { formatDate, formatIDR, formatIDRCompact } from '@/lib/format'
import { useSession } from '@/lib/session'

export const Route = createFileRoute('/provider/customers/$customerId')({ component: CustomerDetail })

const LIFECYCLE = ['Prospect', 'Sales', 'Contract', 'Subscription', 'Onboarding', 'Active Customer', 'Renewal', 'Retention']

function CustomerDetail() {
  const { customerId } = Route.useParams()
  const s = useSaas()
  const { session } = useSession()
  const invalidate = useInvalidate()
  const [dialog, setDialog] = useState<'activate' | 'trial' | null>(null)
  const templates = useList('industryTemplates').data.filter((t) => t.active)
  const c = s.customers.find((x) => x.id === customerId)
  if (!c) return <EmptyState title="Customer not found" />
  const templateField: FieldConfig = {
    name: 'templateId',
    label: 'Industry template',
    type: 'select',
    options: templates.map((t) => ({ value: t.id, label: t.name })),
    required: true,
    help: 'Sets the workspace menus, terminology and starting master data. The customer can adjust everything afterwards.',
  }
  const actor = session?.userName ?? 'SaaS Admin'
  const subs = s.subs.filter((x) => x.customerId === c.id)
  const sub = subs.find((x) => x.status !== 'Cancelled') ?? subs[0]
  const tenant = s.tenants.find((t) => t.customerId === c.id)
  const invoices = s.invoices.filter((i) => i.customerId === c.id).sort((a, b) => b.issueDate.localeCompare(a.issueDate))
  const events = s.events.filter((e) => e.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date))
  const tickets = s.tickets.filter((t) => t.customerId === c.id)
  const health = s.health.find((h) => h.customerId === c.id)
  const stage = c.status === 'Prospect' ? 0 : c.status === 'Registered' ? 2 : c.status === 'Trial' ? 3 : ['Active', 'Past Due'].includes(c.status) ? 5 : c.status === 'Suspended' ? 6 : 7
  const run = (fn: () => void, msg: string) => {
    fn()
    toast.success(msg)
    invalidate()
  }

  return (
    <>
      <PageHeader
        back={{ to: '/provider/customers', label: 'Customers' }}
        title={c.companyName}
        description={`${c.industry} · ${c.companySize} employees · ${c.address}`}
        meta={
          <>
            <StatusBadge status={c.status} />
            {c.verified ? <StatusBadge status="Verified" tone="success" /> : <StatusBadge status="Unverified" tone="warning" />}
          </>
        }
        actions={
          <>
            {c.status === 'Prospect' && <Button variant="outline" onClick={() => run(() => saasActions.register(c, actor), 'Customer registered')}><UserPlus /> Register</Button>}
            {!c.verified && c.status !== 'Prospect' && <Button variant="outline" onClick={() => run(() => saasActions.verify(c, actor), 'Customer verified')}><BadgeCheck /> Verify customer</Button>}
            {c.verified && ['Registered', 'Prospect'].includes(c.status) && <Button variant="outline" onClick={() => setDialog('trial')}><Rocket /> Start trial</Button>}
            {c.verified && ['Registered', 'Trial', 'Cancelled'].includes(c.status) && <Button onClick={() => setDialog('activate')}><PlayCircle /> Activate subscription</Button>}
            {sub && ['Active', 'Past Due'].includes(sub.status) && <Button variant="outline" onClick={() => run(() => saasActions.suspend(sub, actor), 'Subscription suspended')}><PauseCircle /> Suspend</Button>}
            {sub && sub.status === 'Suspended' && <Button onClick={() => run(() => saasActions.reactivate(sub, actor), 'Subscription reactivated')}><PlayCircle /> Reactivate</Button>}
            {sub && ['Active', 'Past Due', 'Suspended', 'Trial'].includes(sub.status) && <Button variant="destructive" onClick={() => run(() => saasActions.cancel(sub, actor), 'Subscription cancelled')}><Ban /> Cancel</Button>}
          </>
        }
      />
      <div className="mb-4 overflow-x-auto"><WorkflowSteps steps={LIFECYCLE} current={stage} /></div>
      <StatGrid cols={4}>
        <StatCard label="Plan" value={s.planName(sub?.planId)} hint={sub ? `${sub.billingCycle} · ${sub.discount}% discount` : 'No subscription'} />
        <StatCard label="MRR" value={sub ? formatIDRCompact(s.mrrOf(sub)) : '—'} />
        <StatCard label="Health score" value={health ? health.score : '—'} hint={health ? `Churn risk ${health.churnRisk}` : undefined} tone={health?.churnRisk === 'High' ? 'danger' : health?.churnRisk === 'Medium' ? 'warning' : 'success'} />
        <StatCard label="Open tickets" value={tickets.filter((t) => !['Resolved', 'Closed'].includes(t.status)).length} />
      </StatGrid>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="Customer information">
          <DetailList cols={1} items={[['Legal business name', c.legalName], ['Primary contact', c.primaryContact], ['Business email', c.email], ['Contact number', c.phone], ['Acquisition source', c.acquisitionSource], ['Account manager', c.accountManager], ['Registration date', formatDate(c.registeredAt)]]} />
        </Section>
        <Section title="Subscription & tenant">
          {sub ? (
            <DetailList cols={1} items={[['Subscription status', <StatusBadge status={sub.status} />], ['Payment status', <StatusBadge status={sub.paymentStatus} />], ['Start date', formatDate(sub.startDate)], [sub.status === 'Trial' ? 'Trial ends' : 'Renewal date', formatDate(sub.trialEndsAt ?? sub.renewalDate)], ['Subscription amount', `${formatIDR(sub.amount)} / ${sub.billingCycle === 'Monthly' ? 'month' : 'year'}`], ['Tenant', tenant ? <Link to="/provider/tenants/$tenantId" params={{ tenantId: tenant.id }} className="text-primary hover:underline">{tenant.slug}</Link> : '—'], ['Active users', tenant ? `${tenant.activeUsers} / ${s.plans.find((p) => p.id === tenant.planId)?.userLimit}` : '—']]} />
          ) : (
            <p className="text-sm text-muted-foreground">No subscription yet.</p>
          )}
        </Section>
        <Section title="Customer health">
          {health ? (
            <div className="flex flex-col gap-3 text-sm">
              {([['Product adoption', health.adoption], ['Engagement', health.engagement], ['Satisfaction (CSAT ×20)', health.csat * 20]] as [string, number][]).map(([l, v]) => (
                <div key={l}><div className="flex justify-between text-xs"><span>{l}</span></div><Meter value={v} /></div>
              ))}
              <p className="text-xs text-muted-foreground">Last account review {formatDate(health.lastAccountReview)} · Next: {health.nextAction}</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No health data yet.</p>
          )}
        </Section>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Section title="Subscription history">
          <ul className="flex flex-col gap-2 text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-3">
                <span>
                  <span className="font-medium">{e.type}</span>
                  {e.fromPlanId && <span className="text-muted-foreground"> · {s.planName(e.fromPlanId)} → {s.planName(e.toPlanId)}</span>}
                  {e.note && <span className="block text-xs text-muted-foreground">{e.note}</span>}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDate(e.date)}</span>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Billing history" actions={<Link to="/provider/billing" className="text-xs text-primary hover:underline">Billing</Link>}>
          <ul className="divide-y text-sm">
            {invoices.slice(0, 8).map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0"><span className="block truncate">{i.description}</span><span className="font-mono text-xs text-muted-foreground">{i.number}</span></span>
                <span className="flex shrink-0 items-center gap-2"><span className="tabular-nums">{formatIDR(invoiceTotalSaas(i))}</span><StatusBadge status={i.status} /></span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
      <FormDialog
        open={!!dialog}
        onOpenChange={(o) => !o && setDialog(null)}
        title={dialog === 'trial' ? 'Start trial' : 'Activate subscription'}
        description={dialog === 'trial' ? '14-day trial — workspace is provisioned immediately.' : 'Confirms commercial terms, activates the workspace and issues the first subscription invoice.'}
        fields={
          dialog === 'trial'
            ? [
                { name: 'planId', label: 'Trial plan', type: 'select', options: s.plans.filter((p) => !p.isCustom).map((p) => ({ value: p.id, label: p.name })), required: true },
                ...(tenant ? [] : [templateField]),
              ]
            : [
                { name: 'planId', label: 'Plan', type: 'select', options: s.plans.map((p) => ({ value: p.id, label: p.name })), required: true },
                ...(tenant ? [] : [templateField]),
                { name: 'billingCycle', label: 'Billing cycle', type: 'select', options: ['Monthly', 'Annual'], required: true },
                { name: 'discount', label: 'Discount (%)', type: 'percent', min: 0, max: 50 },
              ]
        }
        initial={{ planId: sub?.planId ?? 'pl-pro', billingCycle: 'Monthly', discount: 0, templateId: guessTemplateId(c.industry) }}
        onSubmit={(v) => {
          const templateId = v.templateId ? String(v.templateId) : undefined
          if (dialog === 'trial') run(() => saasActions.startTrial(c, String(v.planId), actor, templateId), 'Trial started — workspace provisioned')
          else run(() => saasActions.activate(c, { planId: String(v.planId), billingCycle: v.billingCycle as 'Monthly' | 'Annual', discount: Number(v.discount), templateId }, actor), 'Subscription activated — workspace provisioned')
        }}
      />
    </>
  )
}
