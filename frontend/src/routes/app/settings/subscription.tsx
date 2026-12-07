import { createFileRoute } from '@tanstack/react-router'
import { ArrowUpCircle, Check } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { DetailList, EmptyState, PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useInvalidate, useList } from '@/lib/api'
import { TODAY, formatDate, formatIDR, nowISO } from '@/lib/format'
import { db } from '@/lib/mock/db'
import { useWorkspace } from '@/lib/session'
import type { SaasInvoice } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/app/settings/subscription')({ component: Subscription })

function Subscription() {
  const session = useWorkspace()
  const invalidate = useInvalidate()
  const tenants = useList('tenants').data
  const subs = useList('subscriptions').data
  const plans = useList('plans').data
  const modules = useList('saasModules').data
  const invoices = useList('saasInvoices').data
  const users = useList('workspaceUsers').data
  const tenant = tenants.find((t) => t.id === session.tenantId)
  const sub = subs.find((s) => s.tenantId === session.tenantId)
  if (!tenant || !sub) return <EmptyState title="No subscription found" />
  const plan = plans.find((p) => p.id === sub.planId)
  const mine = invoices.filter((i) => i.customerId === tenant.customerId).sort((a, b) => b.issueDate.localeCompare(a.issueDate))
  const active = users.filter((u) => u.status !== 'Disabled').length

  const requestChange = (planName: string) => {
    db.insert('supportTickets', { number: `SUP-${1050 + Math.floor(Math.random() * 900)}`, customerId: tenant.customerId, subject: `Plan change request → ${planName}`, category: 'Billing', priority: 'Medium', status: 'Open', assignee: 'Rafi Hakim', reporter: session.userName, createdAt: nowISO(), updatedAt: nowISO(), messages: [{ author: session.userName, from: 'customer', body: `We would like to move from ${plan?.name} to ${planName}.`, at: nowISO() }] })
    toast.success('Request sent to ConsultingOS', { description: 'Your account manager will follow up.' })
    invalidate()
  }

  const cols: Columns<SaasInvoice> = [
    { id: 'number', header: 'Invoice', accessorFn: (r) => r.number, cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> },
    { id: 'desc', header: 'Description', accessorFn: (r) => r.description },
    { id: 'period', header: 'Period', accessorFn: (r) => r.period },
    { id: 'due', header: 'Due', accessorFn: (r) => r.dueDate, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'total', header: 'Total', accessorFn: (r) => r.amount - r.discount + r.tax, ...right, cell: ({ getValue }) => formatIDR(getValue()) },
    { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
  ]

  return (
    <>
      <PageHeader title="Subscription & Billing" description="Your ConsultingOS subscription. These are SaaS subscription invoices from ConsultingOS to your company — separate from the project invoices you issue to your clients." />
      <StatGrid cols={4}>
        <StatCard label="Current plan" value={plan?.name} hint={`${sub.billingCycle} billing`} />
        <StatCard label="Subscription status" value={<StatusBadge status={sub.status} className="text-sm" />} hint={`Payment: ${sub.paymentStatus}`} />
        <StatCard label="Users" value={`${active} / ${plan?.userLimit}`} progress={plan?.userLimit ? (active / plan.userLimit) * 100 : 0} />
        <StatCard label="Next renewal" value={formatDate(sub.renewalDate)} hint={`${formatIDR(sub.amount * (1 - sub.discount / 100))} per ${sub.billingCycle === 'Monthly' ? 'month' : 'year'} (excl. VAT)`} />
      </StatGrid>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="Plans" description="Pricing is a hypothesis under market validation" className="lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-3">
            {plans.filter((p) => !p.isCustom).map((p) => (
              <div key={p.id} className={cn('flex flex-col gap-2 rounded-xl border p-4', p.id === plan?.id && 'border-primary ring-1 ring-primary')}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{p.name}</span>
                  {p.id === plan?.id && <StatusBadge status="Current" tone="primary" />}
                </div>
                <div className="text-xl font-semibold">{formatIDR(p.monthlyPrice)}<span className="text-xs font-normal text-muted-foreground">/mo</span></div>
                <div className="text-xs text-muted-foreground">Up to {p.userLimit} users</div>
                <ul className="flex-1 space-y-1 text-xs">
                  {p.moduleIds.slice(0, 6).map((m) => <li key={m} className="flex gap-1.5"><Check className="size-3.5 shrink-0 text-success" />{modules.find((x) => x.id === m)?.name}</li>)}
                  {p.moduleIds.length > 6 && <li className="text-muted-foreground">+{p.moduleIds.length - 6} more</li>}
                </ul>
                {p.id !== plan?.id && (
                  <Button size="sm" variant={p.monthlyPrice > (plan?.monthlyPrice ?? 0) ? 'default' : 'outline'} onClick={() => requestChange(p.name)}>
                    <ArrowUpCircle /> {p.monthlyPrice > (plan?.monthlyPrice ?? 0) ? 'Request upgrade' : 'Request downgrade'}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Section>
        <Section title="Workspace">
          <DetailList cols={1} items={[['Workspace', tenant.name], ['Administrator', tenant.adminName], ['Activated', formatDate(tenant.activatedAt)], ['Enabled modules', tenant.enabledModuleIds.length], ['Discount', `${sub.discount}%`], ['Data region', tenant.dataRegion]]} />
        </Section>
      </div>
      <Section title="Billing history" className="mt-4">
        <DataTable data={mine} columns={cols} hideSearch pageSize={8} emptyText={`No invoices as of ${TODAY}`} />
      </Section>
    </>
  )
}
