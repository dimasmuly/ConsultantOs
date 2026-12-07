import { createFileRoute } from '@tanstack/react-router'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { Meter, PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { CHART_COLORS, ChartTooltip, Legend, axisProps, gridProps, moneyTick } from '@/components/common/charts'
import { useSaas } from '@/features/saas'
import { mrrOn, mrrSeries } from '@/lib/calc'
import { formatIDRCompact, formatPct, sum } from '@/lib/format'
import type { Tenant } from '@/lib/types'

export const Route = createFileRoute('/provider/analytics')({ component: SaasAnalytics })

function SaasAnalytics() {
  const s = useSaas()
  const series = mrrSeries(12, s.subs, s.plans, s.events)
  const start = mrrOn('2026-08-31', s.subs, s.plans, s.events)
  const now = s.kpis.mrr
  const startSubs = s.subs.filter((x) => x.startDate <= '2026-08-31' && x.status !== 'Trial')
  const retainedNow = sum(startSubs, (x) => s.mrrOf(x))
  const churnedMrr = sum(startSubs.filter((x) => !['Active', 'Past Due'].includes(x.status)), (x) => s.plans.find((p) => p.id === x.planId)!.monthlyPrice)
  const nrr = start ? (retainedNow / start) * 100 : 0
  const grr = start ? ((start - churnedMrr) / start) * 100 : 0
  const byIndustry = Object.entries(
    s.subs.reduce<Record<string, number>>((acc, x) => {
      const ind = s.customers.find((c) => c.id === x.customerId)?.industry ?? 'Other'
      acc[ind] = (acc[ind] ?? 0) + s.mrrOf(x)
      return acc
    }, {}),
  ).map(([name, mrr]) => ({ name: name.replace(' Consulting', ''), mrr }))
  const byChannel = Object.entries(
    s.customers.reduce<Record<string, number>>((acc, c) => {
      acc[c.acquisitionSource] = (acc[c.acquisitionSource] ?? 0) + 1
      return acc
    }, {}),
  ).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
  const usageCols: Columns<Tenant> = [
    { id: 'name', header: 'Tenant', accessorFn: (r) => r.name },
    { id: 'plan', header: 'Plan', accessorFn: (r) => s.planName(r.planId) },
    { id: 'users', header: 'Active users', accessorFn: (r) => r.activeUsers, ...right },
    { id: 'seat', header: 'Seat utilization', accessorFn: (r) => r.activeUsers / (s.plans.find((p) => p.id === r.planId)?.userLimit || 1), cell: ({ row }) => <div className="w-36"><Meter value={row.original.activeUsers} max={s.plans.find((p) => p.id === row.original.planId)?.userLimit || 1} /></div> },
    { id: 'modules', header: 'Modules enabled', accessorFn: (r) => r.enabledModuleIds.length, ...right },
    { id: 'adoption', header: 'Adoption score', accessorFn: (r) => s.health.find((h) => h.customerId === r.customerId)?.adoption ?? 0, ...right, cell: ({ getValue }) => (getValue() ? `${getValue()}%` : '—') },
  ]
  return (
    <>
      <PageHeader title="SaaS Product Analytics" description="Recurring revenue, retention, acquisition and product usage. Usage analytics are aggregates only — no customer business data." />
      <StatGrid cols={5}>
        <StatCard label="MRR" value={formatIDRCompact(now)} />
        <StatCard label="ARR" value={formatIDRCompact(now * 12)} />
        <StatCard label="Net Revenue Retention (since Sep)" value={formatPct(nrr, 0)} tone={nrr >= 100 ? 'success' : 'warning'} />
        <StatCard label="Gross Revenue Retention" value={formatPct(grr, 0)} />
        <StatCard label="Trial conversion" value={formatPct(s.kpis.trialConversion, 0)} />
      </StatGrid>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Section title="MRR and paying customers">
          <Legend items={[{ label: 'MRR', color: CHART_COLORS[0] }, { label: 'Paying customers', color: CHART_COLORS[1] }]} />
          <div className="mt-3 h-60">
            <ResponsiveContainer>
              <LineChart data={series}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="month" {...axisProps} />
                <YAxis yAxisId="l" {...axisProps} tickFormatter={moneyTick} width={52} />
                <YAxis yAxisId="r" orientation="right" {...axisProps} width={28} />
                <Tooltip content={<ChartTooltip format={(v) => (v > 1000 ? formatIDRCompact(v) : String(v))} />} />
                <Line yAxisId="l" dataKey="mrr" name="MRR" stroke={CHART_COLORS[0]} strokeWidth={2} dot={false} />
                <Line yAxisId="r" dataKey="customers" name="Paying customers" stroke={CHART_COLORS[1]} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Section>
        <Section title="MRR by segment">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={byIndustry} layout="vertical" margin={{ left: 12 }}>
                <CartesianGrid {...gridProps} horizontal={false} vertical />
                <XAxis type="number" {...axisProps} tickFormatter={moneyTick} />
                <YAxis type="category" dataKey="name" {...axisProps} width={150} />
                <Tooltip content={<ChartTooltip format={formatIDRCompact} />} />
                <Bar dataKey="mrr" name="MRR" fill={CHART_COLORS[2]} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="Acquisition channels" description="Customers by source">
          <ul className="space-y-2 text-sm">
            {byChannel.map((c) => (
              <li key={c.name}>
                <div className="flex justify-between"><span>{c.name}</span><span className="tabular-nums">{c.count}</span></div>
                <Meter value={c.count} max={byChannel[0].count} tone="primary" />
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Customer usage (aggregated)" className="lg:col-span-2">
          <DataTable data={s.tenants.filter((t) => t.status === 'Active')} columns={usageCols} hideSearch pageSize={8} />
        </Section>
      </div>
    </>
  )
}
