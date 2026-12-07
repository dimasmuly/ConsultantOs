import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, BarChart } from 'recharts'
import { AlertTriangle, Briefcase, CircleDollarSign, Users } from 'lucide-react'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { Meter, PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { CHART_COLORS, ChartTooltip, Legend, axisProps, gridProps, moneyTick } from '@/components/common/charts'
import { useList } from '@/lib/api'
import { allocationStatus, currentAllocation, evaluationScore, invoiceDisplayStatus, invoiceOutstanding, laborCostOf, projectFinancials, type ProjectFinancials } from '@/lib/calc'
import { TODAY, formatIDRCompact, formatMonth, formatNumber, formatPct, sum } from '@/lib/format'
import { useFinanceCtx, useNames, useSettings } from '@/lib/lookups'
import { useWorkspaceConfig } from '@/lib/workspace-config'
import { BudgetDashboard } from '@/components/dashboard/budget-dashboard'

export const Route = createFileRoute('/app/')({ component: Dashboard })

function Dashboard() {
  const cfg = useWorkspaceConfig()
  // Workspaces that bill clients get the revenue view; the others a budget & cost view.
  const billing = cfg.has('/app/finance/invoices') || cfg.has('/app/finance/revenue')
  return billing ? <ExecutiveDashboard /> : <BudgetDashboard />
}

function ExecutiveDashboard() {
  const ctx = useFinanceCtx()
  const names = useNames()
  const settings = useSettings()
  const navigate = useNavigate()
  const evaluations = useList('evaluations').data
  const periods = useList('evaluationPeriods').data
  const milestones = useList('milestones').data
  const risks = useList('risksIssues').data
  const deliverables = useList('deliverables').data
  const departments = useList('departments').data
  const trainings = useList('trainings').data

  const activeEmployees = ctx.employees.filter((e) => e.status === 'Active')
  const lastPublished = [...periods].filter((p) => p.status === 'Published').sort((a, b) => b.endDate.localeCompare(a.endDate))[0]
  const openPeriod = periods.find((p) => p.status === 'Open' || p.status === 'In Review')
  const publishedEvals = evaluations.filter((e) => e.periodId === lastPublished?.id)
  const avgKpi = publishedEvals.length ? sum(publishedEvals, (e) => evaluationScore(e) ?? 0) / publishedEvals.length : 0
  const openEvals = evaluations.filter((e) => e.periodId === openPeriod?.id)
  const evalCompletion = openEvals.length ? (openEvals.filter((e) => e.status !== 'Not Started').length / openEvals.length) * 100 : 0

  const consultants = activeEmployees.filter((e) => ctx.members.some((m) => m.employeeId === e.id && m.allocation > 0))
  const allocs = consultants.map((e) => currentAllocation(e.id, ctx.members, ctx.projects))
  const avgUtil = allocs.length ? sum(allocs, (a) => a) / allocs.length : 0
  const allocBuckets = { Available: 0, Optimal: 0, Overallocated: 0 } as Record<string, number>
  allocs.forEach((a) => allocBuckets[allocationStatus(a, settings)]++)

  const activeProjects = ctx.projects.filter((p) => ['Planning', 'In Progress', 'Under Review'].includes(p.status))
  const delayed = milestones.filter((m) => m.status === 'Delayed')
  const delayedProjects = new Set(delayed.map((m) => m.projectId))
  const highRisks = risks.filter((r) => r.status !== 'Closed' && r.impact * r.likelihood >= 12)
  const reviewed = deliverables.filter((d) => ['Accepted', 'Client Revision Required', 'Rejected'].includes(d.status))
  const acceptance = reviewed.length ? (reviewed.filter((d) => d.status === 'Accepted').length / reviewed.length) * 100 : 0
  const totalMs = milestones.filter((m) => m.dueDate <= TODAY)
  const msAchievement = totalMs.length ? (totalMs.filter((m) => m.status === 'Completed').length / totalMs.length) * 100 : 0

  const fins: ProjectFinancials[] = ctx.projects.filter((p) => p.contractId).map((p) => projectFinancials(p, ctx))
  const contractValue = sum(ctx.contracts.filter((c) => c.status === 'Active'), (c) => c.value)
  const recognized = sum(fins, (f) => f.recognized)
  const invoiced = sum(fins, (f) => f.invoiced)
  const collected = sum(fins, (f) => f.collected)
  const directCost = sum(fins, (f) => f.directCost)
  const outstanding = sum(ctx.invoices, (i) => invoiceOutstanding(i, ctx.payments))
  const overdue = ctx.invoices.filter((i) => invoiceDisplayStatus(i, ctx.payments) === 'Overdue')
  const gp = recognized - directCost
  const budgetTotal = sum(fins, (f) => f.budget)
  const budgetUsed = sum(fins.filter((f) => f.budget), (f) => f.directCost)

  // monthly revenue vs cost (2026)
  const emp = new Map(ctx.employees.map((e) => [e.id, e]))
  const months = Array.from({ length: 11 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`)
  const monthly = months.map((m) => {
    const rev = sum(ctx.revenue.filter((r) => r.period === m), (r) => r.amount)
    const labor = laborCostOf(ctx.timesheets.filter((t) => t.date.startsWith(m) && t.projectId !== 'internal'), emp)
    const exp = sum(ctx.expenses.filter((e) => e.date.startsWith(m) && ['Approved', 'Paid'].includes(e.status)), (e) => e.amount)
    return { month: formatMonth(m).slice(0, 3), Revenue: rev, 'Direct cost': labor + exp, Margin: rev ? ((rev - labor - exp) / rev) * 100 : 0 }
  })

  const deptPerf = departments
    .filter((d) => !d.parentId || d.parentId === 'd2')
    .map((d) => {
      const ids = activeEmployees.filter((e) => e.departmentId === d.id).map((e) => e.id)
      const evs = publishedEvals.filter((e) => ids.includes(e.employeeId))
      return { name: d.code, full: d.name, score: evs.length ? sum(evs, (e) => evaluationScore(e) ?? 0) / evs.length : 0 }
    })
    .filter((d) => d.score > 0)

  const healthCols: Columns<ProjectFinancials> = [
    { id: 'project', header: 'Project', accessorFn: (r) => r.project.name, cell: ({ row }) => <div className="max-w-64"><div className="truncate font-medium">{row.original.project.name}</div><div className="text-xs text-muted-foreground">{row.original.project.code} · {names.client(row.original.project.clientId)}</div></div> },
    { id: 'status', header: 'Status', accessorFn: (r) => r.project.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
    { id: 'progress', header: 'Progress', accessorFn: (r) => r.project.progress, cell: ({ getValue }) => <div className="w-28"><Meter value={getValue()} tone="primary" /></div> },
    { id: 'budget', header: 'Budget used', accessorFn: (r) => r.budgetUtilization, cell: ({ row }) => (row.original.budget ? <div className="w-28"><Meter value={row.original.directCost} max={row.original.budget} /></div> : <span className="text-xs text-muted-foreground">No approved budget</span>) },
    { id: 'margin', header: 'Gross margin', accessorFn: (r) => r.grossMargin, ...right, cell: ({ getValue }) => formatPct(getValue()) },
    { id: 'ar', header: 'Outstanding', accessorFn: (r) => r.outstanding, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
  ]

  return (
    <>
      <PageHeader
        title="Executive Dashboard"
        description={`Integrated view of People, Project and Business performance · as of ${TODAY}`}
        meta={
          <>
            {overdue.length > 0 && (
              <Link to="/app/finance/receivables" className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive">
                <AlertTriangle className="size-3.5" /> {overdue.length} overdue invoices
              </Link>
            )}
            {delayed.length > 0 && (
              <Link to="/app/projects" className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 text-xs font-medium text-warning">
                <AlertTriangle className="size-3.5" /> {delayed.length} delayed milestones
              </Link>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-6">
        <div>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><Users className="size-4" /> People</h2>
          <StatGrid cols={6}>
            <StatCard label="Total employees" value={activeEmployees.length} hint={`${departments.length} departments`} />
            <StatCard label={`Avg KPI score (${lastPublished?.name ?? '—'})`} value={avgKpi.toFixed(2)} hint="Scale 1–5" />
            <StatCard label="Employee utilization" value={formatPct(avgUtil, 0)} hint={`${allocBuckets.Overallocated} overallocated`} tone={allocBuckets.Overallocated ? 'warning' : 'default'} />
            <StatCard label={`Evaluation completion (${openPeriod?.name ?? '—'})`} value={formatPct(evalCompletion, 0)} progress={evalCompletion} />
            <StatCard label="Training programs" value={trainings.length} hint={`${trainings.filter((t) => t.status === 'Completed').length} completed`} />
            <StatCard label="Department performance" value={deptPerf.length ? Math.max(...deptPerf.map((d) => d.score)).toFixed(2) : '—'} hint={`Top: ${deptPerf.sort((a, b) => b.score - a.score)[0]?.full ?? '—'}`} />
          </StatGrid>
        </div>
        <div>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><Briefcase className="size-4" /> Project</h2>
          <StatGrid cols={6}>
            <StatCard label="Active projects" value={activeProjects.length} hint={`${ctx.projects.length} in portfolio`} />
            <StatCard label="Delayed projects" value={delayedProjects.size} tone={delayedProjects.size ? 'danger' : 'success'} hint={`${delayed.length} milestones past due`} />
            <StatCard label="Milestone achievement" value={formatPct(msAchievement, 0)} progress={msAchievement} />
            <StatCard label="High / critical risks" value={highRisks.length} tone={highRisks.length ? 'warning' : 'success'} />
            <StatCard label="Deliverable acceptance" value={formatPct(acceptance, 0)} hint={`${reviewed.length} reviewed by client`} />
            <StatCard label="Resource allocation" value={`${allocBuckets.Optimal}/${allocs.length}`} hint="consultants in optimal band" />
          </StatGrid>
        </div>
        <div>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><CircleDollarSign className="size-4" /> Business</h2>
          <StatGrid cols={6}>
            <StatCard label="Active contract value" value={formatIDRCompact(contractValue)} />
            <StatCard label="Recognized revenue" value={formatIDRCompact(recognized)} hint={`Invoiced ${formatIDRCompact(invoiced)}`} />
            <StatCard label="Collected" value={formatIDRCompact(collected)} hint="excl. VAT" />
            <StatCard label="Outstanding receivables" value={formatIDRCompact(outstanding)} tone={overdue.length ? 'warning' : 'default'} hint={`${overdue.length} overdue`} />
            <StatCard label="Gross profit / margin" value={formatIDRCompact(gp)} hint={`Margin ${formatPct(recognized ? (gp / recognized) * 100 : 0)}`} tone="success" />
            <StatCard label="Budget utilization" value={formatPct(budgetTotal ? (budgetUsed / budgetTotal) * 100 : 0, 0)} hint={`Variance ${formatIDRCompact(budgetTotal - budgetUsed)}`} progress={budgetTotal ? (budgetUsed / budgetTotal) * 100 : 0} />
          </StatGrid>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Section title="Revenue vs direct cost (2026)" description="Recognized revenue (percentage of completion) vs labor + approved expenses" className="lg:col-span-2">
            <Legend items={[{ label: 'Revenue', color: CHART_COLORS[0] }, { label: 'Direct cost', color: CHART_COLORS[3] }, { label: 'Margin %', color: CHART_COLORS[1] }]} />
            <div className="mt-3 h-64">
              <ResponsiveContainer>
                <ComposedChart data={monthly}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="month" {...axisProps} />
                  <YAxis yAxisId="l" {...axisProps} tickFormatter={moneyTick} width={56} />
                  <YAxis yAxisId="r" orientation="right" {...axisProps} tickFormatter={(v) => `${v}%`} width={40} />
                  <Tooltip content={<ChartTooltip format={(v) => (v < 1000 ? `${v.toFixed(1)}%` : formatIDRCompact(v))} />} />
                  <Bar yAxisId="l" dataKey="Revenue" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="l" dataKey="Direct cost" fill={CHART_COLORS[3]} radius={[4, 4, 0, 0]} />
                  <Line yAxisId="r" dataKey="Margin" name="Margin %" stroke={CHART_COLORS[1]} strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Section>
          <Section title="Department performance" description={`Average KPI score · ${lastPublished?.name ?? ''}`}>
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={deptPerf} layout="vertical" margin={{ left: 8 }}>
                  <CartesianGrid {...gridProps} horizontal={false} vertical />
                  <XAxis type="number" domain={[0, 5]} {...axisProps} />
                  <YAxis type="category" dataKey="name" {...axisProps} width={44} />
                  <Tooltip content={<ChartTooltip format={(v) => v.toFixed(2)} />} />
                  <Bar dataKey="score" name="Avg score" fill={CHART_COLORS[1]} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>
        </div>

        <Section title="Project health" description="Progress, budget burn, margin and receivables per project" actions={<Link className="text-xs text-primary hover:underline" to="/app/projects">View portfolio</Link>}>
          <DataTable data={fins} columns={healthCols} hideSearch pageSize={8} onRowClick={(r) => navigate({ to: '/app/projects/$projectId', params: { projectId: r.project.id } })} />
        </Section>
        <p className="text-xs text-muted-foreground">
          Report principles: period = YTD {TODAY.slice(0, 4)}; sources = approved timesheets, approved/paid expenses, invoices & payments; owner = Director; refreshed on every change. Amounts in IDR, {formatNumber(ctx.projects.length)} projects.
        </p>
      </div>
    </>
  )
}
