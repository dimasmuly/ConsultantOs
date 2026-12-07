import { createFileRoute, Link } from '@tanstack/react-router'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { CHART_COLORS, ChartTooltip, Legend, axisProps, gridProps, moneyTick } from '@/components/common/charts'
import { AGING_BUCKETS, agingBucket, invoiceDisplayStatus, invoiceOutstanding, projectFinancials } from '@/lib/calc'
import { formatIDRCompact, formatMonth, formatPct, sum } from '@/lib/format'
import { useFinanceCtx, useNames } from '@/lib/lookups'
import { useList } from '@/lib/api'

export const Route = createFileRoute('/app/finance/')({ component: FinancialOverview })

function FinancialOverview() {
  const ctx = useFinanceCtx()
  const names = useNames()
  const categories = useList('costCategories').data
  const fins = ctx.projects.filter((p) => p.contractId).map((p) => projectFinancials(p, ctx))
  const contractValue = sum(ctx.contracts.filter((c) => c.status !== 'Terminated'), (c) => c.value)
  const recognized = sum(fins, (f) => f.recognized)
  const invoiced = sum(fins, (f) => f.invoiced)
  const collected = sum(fins, (f) => f.collected)
  const cost = sum(fins, (f) => f.directCost)
  const ar = sum(ctx.invoices, (i) => invoiceOutstanding(i, ctx.payments))
  const overdue = ctx.invoices.filter((i) => invoiceDisplayStatus(i, ctx.payments) === 'Overdue')

  const funnel = [
    { stage: 'Contract value', value: contractValue },
    { stage: 'Recognized', value: recognized },
    { stage: 'Invoiced', value: invoiced },
    { stage: 'Collected', value: collected },
  ]
  const byCat = categories.map((c) => ({ name: c.name, value: sum(fins, (f) => f.costByCategory[c.id] ?? 0) })).filter((x) => x.value > 0)
  const aging = AGING_BUCKETS.map((b) => ({ bucket: b, amount: sum(ctx.invoices.filter((i) => invoiceOutstanding(i, ctx.payments) > 0 && agingBucket(i.dueDate) === b), (i) => invoiceOutstanding(i, ctx.payments)) }))
  const months = Array.from({ length: 11 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`)
  let cum = 0
  const cash = months.map((m) => {
    const inflow = sum(ctx.payments.filter((p) => p.date.startsWith(m)), (p) => p.amount)
    const outflow = sum(ctx.expenses.filter((e) => e.date.startsWith(m) && e.status === 'Paid'), (e) => e.amount)
    cum += inflow - outflow
    return { month: formatMonth(m).slice(0, 3), Inflow: inflow, Outflow: outflow, Cumulative: cum }
  })

  return (
    <>
      <PageHeader title="Financial Overview" description="Contract value, planned/recognized revenue, invoiced and collected amounts, costs and receivables. Profitability and cash flow are reported separately." />
      <StatGrid cols={6}>
        <StatCard label="Contract value" value={formatIDRCompact(contractValue)} />
        <StatCard label="Recognized revenue" value={formatIDRCompact(recognized)} />
        <StatCard label="Invoiced" value={formatIDRCompact(invoiced)} />
        <StatCard label="Collected" value={formatIDRCompact(collected)} />
        <StatCard label="Direct project costs" value={formatIDRCompact(cost)} hint={`Gross margin ${formatPct(recognized ? ((recognized - cost) / recognized) * 100 : 0)}`} />
        <StatCard label="Outstanding receivables" value={formatIDRCompact(ar)} tone={overdue.length ? 'danger' : 'default'} hint={<Link to="/app/finance/receivables" className="hover:underline">{overdue.length} overdue invoices</Link>} />
      </StatGrid>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="Revenue pipeline" description="Contract → recognized → invoiced → collected (excl. VAT)">
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={funnel} layout="vertical" margin={{ left: 12 }}>
                <CartesianGrid {...gridProps} horizontal={false} vertical />
                <XAxis type="number" {...axisProps} tickFormatter={moneyTick} />
                <YAxis type="category" dataKey="stage" {...axisProps} width={92} />
                <Tooltip content={<ChartTooltip format={formatIDRCompact} />} />
                <Bar dataKey="value" name="Amount" radius={[0, 4, 4, 0]}>
                  {funnel.map((_, i) => <Cell key={i} fill={CHART_COLORS[i]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
        <Section title="Direct cost by category">
          <div className="flex h-56 items-center gap-4">
            <div className="h-full w-1/2">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={byCat} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="90%" paddingAngle={2}>
                    {byCat.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip content={<ChartTooltip format={formatIDRCompact} />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="flex-1 space-y-1.5 text-xs">
              {byCat.map((c, i) => (
                <li key={c.name} className="flex justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 truncate"><span className="size-2 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />{c.name}</span>
                  <span className="tabular-nums">{formatIDRCompact(c.value)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Section>
        <Section title="Receivable aging">
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={aging}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="bucket" {...axisProps} interval={0} fontSize={10} />
                <YAxis {...axisProps} tickFormatter={moneyTick} width={48} />
                <Tooltip content={<ChartTooltip format={formatIDRCompact} />} />
                <Bar dataKey="amount" name="Outstanding" radius={[4, 4, 0, 0]}>
                  {aging.map((a, i) => <Cell key={a.bucket} fill={i === 0 ? CHART_COLORS[1] : i === 1 ? CHART_COLORS[2] : CHART_COLORS[3]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>
      <Section title="Cash flow (2026)" description="Cash in = client payments (incl. VAT) · cash out = paid project expenses. Reported separately from profitability." className="mt-4">
        <Legend items={[{ label: 'Inflow', color: CHART_COLORS[1] }, { label: 'Outflow', color: CHART_COLORS[3] }, { label: 'Cumulative net', color: CHART_COLORS[0] }]} />
        <div className="mt-3 h-64">
          <ResponsiveContainer>
            <AreaChart data={cash}>
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="month" {...axisProps} />
              <YAxis {...axisProps} tickFormatter={moneyTick} width={56} />
              <Tooltip content={<ChartTooltip format={formatIDRCompact} />} />
              <Area dataKey="Cumulative" name="Cumulative net" stroke={CHART_COLORS[0]} fill={CHART_COLORS[0]} fillOpacity={0.12} strokeWidth={2} />
              <Area dataKey="Inflow" stroke={CHART_COLORS[1]} fill="transparent" strokeWidth={2} />
              <Area dataKey="Outflow" stroke={CHART_COLORS[3]} fill="transparent" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Section>
      <Section title="Top projects by recognized revenue" className="mt-4">
        <ul className="divide-y text-sm">
          {fins
            .slice()
            .sort((a, b) => b.recognized - a.recognized)
            .slice(0, 6)
            .map((f) => (
              <li key={f.project.id} className="grid grid-cols-2 gap-2 py-2 sm:grid-cols-5">
                <Link to="/app/projects/$projectId" params={{ projectId: f.project.id }} className="col-span-2 truncate font-medium hover:underline">{f.project.name}</Link>
                <span className="text-muted-foreground">{names.client(f.project.clientId)}</span>
                <span className="tabular-nums">{formatIDRCompact(f.recognized)}</span>
                <span className="tabular-nums">GM {formatPct(f.grossMargin)}</span>
              </li>
            ))}
        </ul>
      </Section>
    </>
  )
}
