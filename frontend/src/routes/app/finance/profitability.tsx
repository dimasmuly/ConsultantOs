import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { CHART_COLORS, ChartTooltip, Legend, axisProps, gridProps, moneyTick } from '@/components/common/charts'
import { projectFinancials, type ProjectFinancials } from '@/lib/calc'
import { formatIDR, formatIDRCompact, formatPct, sum } from '@/lib/format'
import { useFinanceCtx } from '@/lib/lookups'

export const Route = createFileRoute('/app/finance/profitability')({ component: Profitability })

function Profitability() {
  const ctx = useFinanceCtx()
  const navigate = useNavigate()
  const fins = ctx.projects.filter((p) => p.contractId).map((p) => projectFinancials(p, ctx))
  const rev = sum(fins, (f) => f.recognized)
  const gp = sum(fins, (f) => f.grossProfit)
  const oh = sum(fins, (f) => f.overhead)
  const cols: Columns<ProjectFinancials> = [
    { id: 'p', header: 'Project', accessorFn: (r) => r.project.name, cell: ({ row }) => <div className="max-w-60"><div className="truncate font-medium">{row.original.project.name}</div><div className="text-xs text-muted-foreground">{row.original.project.code}</div></div> },
    { id: 'status', header: 'Status', accessorFn: (r) => r.project.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
    { id: 'rev', header: 'Recognized revenue', accessorFn: (r) => r.recognized, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'labor', header: 'Labor', accessorFn: (r) => r.labor, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'exp', header: 'Expenses', accessorFn: (r) => r.expenses, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'gp', header: 'Gross profit', accessorFn: (r) => r.grossProfit, ...right, cell: ({ getValue }) => <span className="font-medium">{formatIDRCompact(getValue())}</span> },
    { id: 'gm', header: 'Gross margin', accessorFn: (r) => r.grossMargin, ...right, cell: ({ getValue }) => <span className={getValue() < 20 ? 'text-warning' : 'text-success'}>{formatPct(getValue())}</span> },
    { id: 'oh', header: 'Allocated overhead', accessorFn: (r) => r.overhead, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'contrib', header: 'Contribution', accessorFn: (r) => r.contribution, ...right, cell: ({ getValue }) => <span className={getValue() < 0 ? 'text-destructive' : ''}>{formatIDRCompact(getValue())}</span> },
  ]
  const chart = fins.map((f) => ({ name: f.project.code.replace('PRJ-', ''), Revenue: f.recognized, 'Direct cost': f.directCost, Overhead: f.overhead }))
  return (
    <>
      <PageHeader title="Project Profitability" description="Gross Project Profit = Recognized Revenue − Direct Project Costs · Gross Margin = GP ÷ Recognized Revenue · Contribution = GP − Allocated Overhead. Cash flow is reported separately (Financial Overview)." />
      <StatGrid cols={4}>
        <StatCard label="Recognized revenue" value={formatIDRCompact(rev)} />
        <StatCard label="Gross profit" value={formatIDRCompact(gp)} hint={`Margin ${formatPct(rev ? (gp / rev) * 100 : 0)}`} tone="success" />
        <StatCard label="Allocated overhead" value={formatIDRCompact(oh)} hint="Allocated pools only" />
        <StatCard label="Project contribution" value={formatIDRCompact(gp - oh)} />
      </StatGrid>
      <Section title="Revenue, direct cost and overhead by project" className="mt-4">
        <Legend items={[{ label: 'Revenue', color: CHART_COLORS[0] }, { label: 'Direct cost', color: CHART_COLORS[3] }, { label: 'Overhead', color: CHART_COLORS[2] }]} />
        <div className="mt-3 h-64">
          <ResponsiveContainer>
            <BarChart data={chart}>
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="name" {...axisProps} />
              <YAxis {...axisProps} tickFormatter={moneyTick} width={56} />
              <Tooltip content={<ChartTooltip format={formatIDRCompact} />} />
              <Bar dataKey="Revenue" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Direct cost" stackId="c" fill={CHART_COLORS[3]} />
              <Bar dataKey="Overhead" stackId="c" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>
      <div className="mt-4">
        <DataTable data={fins} columns={cols} hideSearch onRowClick={(r) => navigate({ to: '/app/projects/$projectId', params: { projectId: r.project.id } })} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Total gross profit {formatIDR(gp)}. Excludes tax and company-level costs; revenue recognition policy is configurable.</p>
    </>
  )
}
