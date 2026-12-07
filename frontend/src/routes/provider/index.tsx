import { createFileRoute, Link } from '@tanstack/react-router'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { CHART_COLORS, ChartTooltip, axisProps, gridProps, moneyTick } from '@/components/common/charts'
import { invoiceTotalSaas, useSaas } from '@/features/saas'
import { mrrSeries } from '@/lib/calc'
import { TODAY, daysBetween, formatDate, formatIDR, formatIDRCompact, formatPct, sum } from '@/lib/format'

export const Route = createFileRoute('/provider/')({ component: SaasDashboard })

function SaasDashboard() {
  const s = useSaas()
  const k = s.kpis
  const series = mrrSeries(12, s.subs, s.plans, s.events)
  const mix = s.plans
    .filter((p) => !p.isCustom)
    .map((p) => ({ name: p.name, value: sum(s.subs.filter((x) => x.planId === p.id), s.mrrOf), count: s.subs.filter((x) => x.planId === p.id && ['Active', 'Past Due'].includes(x.status)).length }))
  const revenueYtd = sum(s.payments.filter((p) => p.date >= '2026-01-01'), (p) => p.amount)
  const renewals = s.subs.filter((x) => ['Active', 'Past Due', 'Trial'].includes(x.status) && daysBetween(TODAY, x.status === 'Trial' ? (x.trialEndsAt ?? x.renewalDate) : x.renewalDate) <= 30).sort((a, b) => a.renewalDate.localeCompare(b.renewalDate))
  const outstanding = s.invoices.filter((i) => ['Issued', 'Overdue'].includes(i.status))
  const openTickets = s.tickets.filter((t) => !['Resolved', 'Closed'].includes(t.status))
  const resolved = s.tickets.filter((t) => ['Resolved', 'Closed'].includes(t.status))
  const avgResolutionH = resolved.length ? sum(resolved, (t) => (new Date(t.updatedAt).getTime() - new Date(t.createdAt).getTime()) / 3.6e6) / resolved.length : 0

  return (
    <>
      <PageHeader title="SaaS Provider Dashboard" description={`ConsultingOS business performance · as of ${TODAY}. Customer business data is never shown here — only subscription & usage aggregates.`} />
      <StatGrid cols={6}>
        <StatCard label="Monthly Recurring Revenue" value={formatIDRCompact(k.mrr)} hint={`ARR ${formatIDRCompact(k.arr)}`} tone="success" />
        <StatCard label="Total SaaS customers" value={k.totalCustomers} hint={`${k.newCustomers} new in 2026`} />
        <StatCard label="Active tenants" value={k.activeTenants} hint={`${s.tenants.length} provisioned`} />
        <StatCard label="Trial accounts" value={k.trials} hint={`Conversion ${formatPct(k.trialConversion, 0)}`} />
        <StatCard label="Churn (YTD)" value={formatPct(k.churnRate)} hint={`Retention ${formatPct(k.retentionRate)}`} tone={k.churnRate > 10 ? 'warning' : 'default'} />
        <StatCard label="ARPA" value={formatIDRCompact(k.arpa)} hint="per account / month" />
        <StatCard label="CAC" value={formatIDRCompact(k.cac)} hint="Marketing & sales ÷ new customers" />
        <StatCard label="LTV" value={formatIDRCompact(k.ltv)} hint={`LTV:CAC ${(k.ltv / Math.max(1, k.cac)).toFixed(1)}×`} />
        <StatCard label="Subscription revenue YTD" value={formatIDRCompact(revenueYtd)} hint="Cash collected incl. VAT" />
        <StatCard label="Outstanding invoices" value={outstanding.length} hint={formatIDRCompact(sum(outstanding, invoiceTotalSaas))} tone={outstanding.some((i) => i.status === 'Overdue') ? 'danger' : 'default'} />
        <StatCard label="Open support tickets" value={openTickets.length} hint={`${openTickets.filter((t) => ['High', 'Urgent'].includes(t.priority)).length} high/urgent`} />
        <StatCard label="Avg resolution time" value={`${avgResolutionH.toFixed(0)} h`} hint="Support performance" />
      </StatGrid>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="MRR trend" description="Last 12 months (annual plans normalized monthly, discounts applied)" className="lg:col-span-2">
          <div className="h-64">
            <ResponsiveContainer>
              <AreaChart data={series}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="month" {...axisProps} />
                <YAxis {...axisProps} tickFormatter={moneyTick} width={52} />
                <Tooltip content={<ChartTooltip format={formatIDRCompact} />} />
                <Area dataKey="mrr" name="MRR" stroke={CHART_COLORS[0]} fill={CHART_COLORS[0]} fillOpacity={0.15} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Section>
        <Section title="MRR by plan">
          <div className="h-40">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={mix} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="90%" paddingAngle={2}>
                  {mix.map((_, i) => <Cell key={i} fill={CHART_COLORS[i]} />)}
                </Pie>
                <Tooltip content={<ChartTooltip format={formatIDRCompact} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 space-y-1.5 text-sm">
            {mix.map((m, i) => (
              <li key={m.name} className="flex justify-between">
                <span className="inline-flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: CHART_COLORS[i] }} />{m.name} <span className="text-xs text-muted-foreground">({m.count})</span></span>
                <span className="tabular-nums">{formatIDRCompact(m.value)}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Section title="Renewal forecast — next 30 days" actions={<Link to="/provider/subscriptions" className="text-xs text-primary hover:underline">All subscriptions</Link>}>
          <ul className="divide-y text-sm">
            {renewals.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                <Link to="/provider/customers/$customerId" params={{ customerId: r.customerId }} className="truncate hover:underline">{s.customerName(r.customerId)}</Link>
                <span className="flex shrink-0 items-center gap-2 text-xs">
                  {s.planName(r.planId)} · {formatDate(r.status === 'Trial' ? r.trialEndsAt : r.renewalDate)}
                  <StatusBadge status={r.status} />
                </span>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Subscription payment status" actions={<Link to="/provider/billing" className="text-xs text-primary hover:underline">Billing</Link>}>
          <ul className="divide-y text-sm">
            {outstanding.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="block truncate">{s.customerName(i.customerId)}</span>
                  <span className="font-mono text-xs text-muted-foreground">{i.number} · due {formatDate(i.dueDate)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2"><span className="tabular-nums">{formatIDR(invoiceTotalSaas(i))}</span><StatusBadge status={i.status} /></span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  )
}
