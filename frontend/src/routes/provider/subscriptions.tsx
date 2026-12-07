import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ArrowDownCircle, ArrowUpCircle, Ban, PauseCircle, PlayCircle, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useSaas } from '@/features/saas'
import { saasActions } from '@/features/saas-actions'
import { useInvalidate } from '@/lib/api'
import { formatDate, formatIDR, formatIDRCompact } from '@/lib/format'
import { useSession } from '@/lib/session'
import type { Subscription, SubscriptionEvent } from '@/lib/types'

export const Route = createFileRoute('/provider/subscriptions')({ component: Subscriptions })

function Subscriptions() {
  const s = useSaas()
  const { session } = useSession()
  const navigate = useNavigate()
  const invalidate = useInvalidate()
  const actor = session?.userName ?? 'SaaS Admin'
  const [, force] = useState(0)
  const run = (fn: () => void, msg: string) => {
    fn()
    toast.success(msg)
    invalidate()
    force((x) => x + 1)
  }
  const cols: Columns<Subscription> = [
    { id: 'customer', header: 'Customer', accessorFn: (r) => s.customerName(r.customerId), cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> },
    { id: 'plan', header: 'Plan', accessorFn: (r) => s.planName(r.planId) },
    { id: 'cycle', header: 'Billing cycle', accessorFn: (r) => r.billingCycle },
    { id: 'start', header: 'Start', accessorFn: (r) => r.startDate, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'renewal', header: 'Renewal', accessorFn: (r) => r.trialEndsAt ?? r.renewalDate, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'amount', header: 'Amount', accessorFn: (r) => r.amount, ...right, cell: ({ getValue }) => formatIDR(getValue()) },
    { id: 'discount', header: 'Discount', accessorFn: (r) => r.discount, ...right, cell: ({ getValue }) => (getValue() ? `${getValue()}%` : '—') },
    { id: 'mrr', header: 'MRR', accessorFn: (r) => s.mrrOf(r), ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'payment', header: 'Payment', accessorFn: (r) => r.paymentStatus, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
    { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
    {
      id: '_a',
      header: '',
      cell: ({ row }) => {
        const sub = row.original
        const plan = s.plans.find((p) => p.id === sub.planId)!
        const higher = s.plans.filter((p) => !p.isCustom && p.monthlyPrice > plan.monthlyPrice)
        const lower = s.plans.filter((p) => !p.isCustom && p.monthlyPrice < plan.monthlyPrice)
        return (
          <div onClick={(e) => e.stopPropagation()} className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="xs" variant="outline">Manage</Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {['Active', 'Past Due'].includes(sub.status) && <DropdownMenuItem onClick={() => run(() => saasActions.renew(sub, actor), 'Renewed — invoice issued')}><RefreshCw /> Renew now</DropdownMenuItem>}
                {sub.status !== 'Cancelled' && higher.map((p) => <DropdownMenuItem key={p.id} onClick={() => run(() => saasActions.changePlan(sub, p.id, actor), `Upgraded to ${p.name}`)}><ArrowUpCircle /> Upgrade to {p.name}</DropdownMenuItem>)}
                {sub.status !== 'Cancelled' && lower.map((p) => <DropdownMenuItem key={p.id} onClick={() => run(() => saasActions.changePlan(sub, p.id, actor), `Downgraded to ${p.name}`)}><ArrowDownCircle /> Downgrade to {p.name}</DropdownMenuItem>)}
                <DropdownMenuSeparator />
                {['Active', 'Past Due'].includes(sub.status) && <DropdownMenuItem onClick={() => run(() => saasActions.suspend(sub, actor), 'Suspended')}><PauseCircle /> Suspend</DropdownMenuItem>}
                {sub.status === 'Suspended' && <DropdownMenuItem onClick={() => run(() => saasActions.reactivate(sub, actor), 'Reactivated')}><PlayCircle /> Reactivate</DropdownMenuItem>}
                {sub.status !== 'Cancelled' && <DropdownMenuItem variant="destructive" onClick={() => run(() => saasActions.cancel(sub, actor), 'Cancelled')}><Ban /> Cancel</DropdownMenuItem>}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )
      },
    },
  ]
  const ecols: Columns<SubscriptionEvent> = [
    { id: 'date', header: 'Date', accessorFn: (r) => r.date, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'customer', header: 'Customer', accessorFn: (r) => s.customerName(r.customerId) },
    { id: 'type', header: 'Event', accessorFn: (r) => r.type, cell: ({ getValue }) => <StatusBadge status={getValue()} tone={['Upgrade', 'Activated', 'Reactivation', 'Renewal'].includes(getValue()) ? 'success' : ['Downgrade', 'Suspension'].includes(getValue()) ? 'warning' : getValue() === 'Cancellation' ? 'danger' : 'info'} /> },
    { id: 'plan', header: 'Plan change', accessorFn: (r) => (r.fromPlanId ? `${s.planName(r.fromPlanId)} → ${s.planName(r.toPlanId)}` : s.planName(r.toPlanId)) },
    { id: 'note', header: 'Note', accessorFn: (r) => r.note ?? '' },
  ]
  return (
    <>
      <PageHeader title="Subscription Management" description="Plans, activation, monthly & annual billing, trials, upgrades, downgrades, renewals, cancellations, suspensions, reactivations and full history." />
      <StatGrid cols={5}>
        <StatCard label="Active" value={s.subs.filter((x) => x.status === 'Active').length} tone="success" />
        <StatCard label="Trial" value={s.subs.filter((x) => x.status === 'Trial').length} />
        <StatCard label="Past due" value={s.subs.filter((x) => x.status === 'Past Due').length} tone="warning" />
        <StatCard label="Annual / monthly" value={`${s.subs.filter((x) => x.billingCycle === 'Annual' && x.status !== 'Cancelled').length} / ${s.subs.filter((x) => x.billingCycle === 'Monthly' && x.status !== 'Cancelled').length}`} />
        <StatCard label="MRR" value={formatIDRCompact(s.kpis.mrr)} />
      </StatGrid>
      <Tabs defaultValue="subs" className="mt-6">
        <TabsList>
          <TabsTrigger value="subs">Subscriptions</TabsTrigger>
          <TabsTrigger value="history">Subscription history</TabsTrigger>
        </TabsList>
        <TabsContent value="subs" className="mt-4">
          <DataTable data={s.subs} columns={cols} filters={[{ id: 'plan', label: 'Plan' }, { id: 'status', label: 'Status' }, { id: 'cycle', label: 'Cycle' }]} onRowClick={(r) => navigate({ to: '/provider/customers/$customerId', params: { customerId: r.customerId } })} />
        </TabsContent>
        <TabsContent value="history" className="mt-4">
          <DataTable data={s.events.slice().sort((a, b) => b.date.localeCompare(a.date))} columns={ecols} filters={[{ id: 'type', label: 'Event' }]} />
        </TabsContent>
      </Tabs>
    </>
  )
}
