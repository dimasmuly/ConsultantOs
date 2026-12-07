import { Link, useNavigate } from '@tanstack/react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, Briefcase, CircleDollarSign, Users } from 'lucide-react'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { Meter, PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { CHART_COLORS, ChartTooltip, Legend, axisProps, gridProps, moneyTick } from '@/components/common/charts'
import { useList } from '@/lib/api'
import { activeBudget, budgetTotal, evaluationScore, isCountedExpense } from '@/lib/calc'
import { TODAY, formatIDRCompact, formatMonth, formatPct, sum } from '@/lib/format'
import type { Project } from '@/lib/types'
import { useWorkspaceConfig } from '@/lib/workspace-config'

interface ProjectCost {
  project: Project
  budget: number
  actual: number
  pending: number
  openRisks: number
  delayed: number
}

/** Executive dashboard for workspaces without client billing: people, delivery, budget & cost. */
export function BudgetDashboard() {
  const navigate = useNavigate()
  const cfg = useWorkspaceConfig()
  const employees = useList('employees').data
  const departments = useList('departments').data
  const evaluations = useList('evaluations').data
  const periods = useList('evaluationPeriods').data
  const trainings = useList('trainings').data
  const projects = useList('projects').data
  const milestones = useList('milestones').data
  const risks = useList('risksIssues').data
  const changeRequests = useList('changeRequests').data
  const budgets = useList('budgets').data
  const expenses = useList('expenses').data
  const approvals = useList('approvals').data

  /* People */
  const active = employees.filter((e) => e.status === 'Active')
  const lastPublished = [...periods].filter((p) => p.status === 'Published').sort((a, b) => b.endDate.localeCompare(a.endDate))[0]
  const openPeriod = periods.find((p) => p.status === 'Open' || p.status === 'In Review')
  const publishedEvals = evaluations.filter((e) => e.periodId === lastPublished?.id)
  const avgKpi = publishedEvals.length ? sum(publishedEvals, (e) => evaluationScore(e) ?? 0) / publishedEvals.length : 0
  const openEvals = evaluations.filter((e) => e.periodId === openPeriod?.id)
  const evalCompletion = openEvals.length ? (openEvals.filter((e) => e.status !== 'Not Started').length / openEvals.length) * 100 : 0
  const deptPerf = departments
    .map((d) => {
      const ids = new Set(active.filter((e) => e.departmentId === d.id).map((e) => e.id))
      const evs = publishedEvals.filter((e) => ids.has(e.employeeId))
      return { name: d.code, full: d.name, score: evs.length ? sum(evs, (e) => evaluationScore(e) ?? 0) / evs.length : 0 }
    })
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score)
  const underTarget = publishedEvals.filter((e) => (evaluationScore(e) ?? 5) < 3).length

  /* Project */
  const activeProjects = projects.filter((p) => ['Planning', 'In Progress', 'Under Review'].includes(p.status))
  const delayed = milestones.filter((m) => m.status === 'Delayed')
  const delayedProjects = new Set(delayed.map((m) => m.projectId))
  const highRisks = risks.filter((r) => r.status !== 'Closed' && r.impact * r.likelihood >= 12)
  const dueMs = milestones.filter((m) => m.dueDate <= TODAY)
  const msAchievement = dueMs.length ? (dueMs.filter((m) => m.status === 'Completed').length / dueMs.length) * 100 : 0
  const openCrs = changeRequests.filter((c) => c.status === 'Pending Approval' || c.status === 'Draft')
  const unitsInDev = sum(activeProjects, (p) => p.units ?? 0)

  /* Business */
  const rows: ProjectCost[] = projects
    .filter((p) => p.status !== 'Cancelled')
    .map((p) => {
      const exps = expenses.filter((e) => e.projectId === p.id)
      return {
        project: p,
        budget: budgetTotal(activeBudget(p.id, budgets)),
        actual: sum(exps.filter(isCountedExpense), (e) => e.amount),
        pending: sum(exps.filter((e) => e.status === 'Pending Approval'), (e) => e.amount),
        openRisks: risks.filter((r) => r.projectId === p.id && r.status !== 'Closed').length,
        delayed: milestones.filter((m) => m.projectId === p.id && m.status === 'Delayed').length,
      }
    })
  const withBudget = rows.filter((r) => r.budget > 0)
  const totalBudget = sum(withBudget, (r) => r.budget)
  const totalActual = sum(withBudget, (r) => r.actual)
  const utilization = totalBudget ? (totalActual / totalBudget) * 100 : 0
  const overBudget = withBudget.filter((r) => r.actual > r.budget)
  const pendingExpenses = expenses.filter((e) => e.status === 'Pending Approval')
  const pendingApprovals = approvals.filter((a) => a.status === 'Pending')
  const pendingBudgets = budgets.filter((b) => b.status === 'Pending Approval')

  const costChart = withBudget.map((r) => ({ name: r.project.code, 'Budget (RAB)': r.budget, 'Actual cost': r.actual }))
  const months = Array.from({ length: Number(TODAY.slice(5, 7)) }, (_, i) => `${TODAY.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`)
  const monthly = months.map((m) => ({ month: formatMonth(m).slice(0, 3), Spend: sum(expenses.filter((e) => e.date.startsWith(m) && isCountedExpense(e)), (e) => e.amount) }))

  const cols: Columns<ProjectCost> = [
    {
      id: 'project',
      header: 'Project',
      accessorFn: (r) => r.project.name,
      cell: ({ row }) => (
        <div className="max-w-64">
          <div className="truncate font-medium">{row.original.project.name}</div>
          <div className="truncate text-xs text-muted-foreground">
            {row.original.project.code}
            {cfg.projectLocation && row.original.project.location ? ` · ${row.original.project.location}` : ''}
          </div>
        </div>
      ),
    },
    ...(cfg.projectUnits ? ([{ id: 'units', header: 'Units', accessorFn: (r) => r.project.units ?? 0, ...right }] satisfies Columns<ProjectCost>) : []),
    { id: 'status', header: 'Status', accessorFn: (r) => r.project.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
    { id: 'progress', header: 'Progress', accessorFn: (r) => r.project.progress, cell: ({ getValue }) => <div className="w-28"><Meter value={getValue()} tone="primary" /></div> },
    {
      id: 'budget',
      header: 'Budget used',
      accessorFn: (r) => (r.budget ? r.actual / r.budget : 0),
      cell: ({ row }) => (row.original.budget ? <div className="w-28"><Meter value={row.original.actual} max={row.original.budget} /></div> : <span className="text-xs text-muted-foreground">No approved RAB</span>),
    },
    { id: 'variance', header: 'Remaining budget', accessorFn: (r) => r.budget - r.actual, ...right, cell: ({ row, getValue }) => (row.original.budget ? <span className={getValue() < 0 ? 'font-medium text-destructive' : ''}>{formatIDRCompact(getValue())}</span> : '—') },
    { id: 'risks', header: 'Open risks', accessorFn: (r) => r.openRisks, ...right },
    { id: 'delayed', header: 'Delayed milestones', accessorFn: (r) => r.delayed, ...right, cell: ({ getValue }) => <span className={getValue() ? 'font-medium text-warning' : 'text-muted-foreground'}>{getValue()}</span> },
  ]

  return (
    <>
      <PageHeader
        title="Executive Dashboard"
        description={`People, project delivery, budget and cost · as of ${TODAY}`}
        meta={
          <>
            {overBudget.length > 0 && (
              <Link to="/app/finance/budgets" className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive">
                <AlertTriangle className="size-3.5" /> {overBudget.length} over budget
              </Link>
            )}
            {delayed.length > 0 && (
              <Link to="/app/projects" className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 text-xs font-medium text-warning">
                <AlertTriangle className="size-3.5" /> {delayed.length} delayed milestones
              </Link>
            )}
            {pendingApprovals.length > 0 && (
              <Link to="/app/approvals" className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                {pendingApprovals.length} awaiting approval
              </Link>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-6">
        <div>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><Users className="size-4" /> People</h2>
          <StatGrid cols={6}>
            <StatCard label="Total employees" value={active.length} hint={`${departments.length} departments`} />
            <StatCard label={`Avg KPI score (${lastPublished?.name ?? '—'})`} value={avgKpi.toFixed(2)} hint="Scale 1–5" />
            <StatCard label="Below target (< 3.0)" value={underTarget} tone={underTarget ? 'warning' : 'success'} hint="employees last period" />
            <StatCard label={`Evaluation completion (${openPeriod?.name ?? '—'})`} value={formatPct(evalCompletion, 0)} progress={evalCompletion} />
            <StatCard label="Training programs" value={trainings.length} hint={`${trainings.filter((t) => t.status === 'Completed').length} completed`} />
            <StatCard label="Top department" value={deptPerf[0]?.score.toFixed(2) ?? '—'} hint={deptPerf[0]?.full ?? '—'} />
          </StatGrid>
        </div>
        <div>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><Briefcase className="size-4" /> Project</h2>
          <StatGrid cols={6}>
            <StatCard label="Active projects" value={activeProjects.length} hint={`${projects.length} in portfolio`} />
            {cfg.projectUnits ? (
              <StatCard label="Units in development" value={unitsInDev} hint="across active projects" />
            ) : (
              <StatCard label="Completed projects" value={projects.filter((p) => ['Completed', 'Closed'].includes(p.status)).length} hint="completed or closed" />
            )}
            <StatCard label="Delayed projects" value={delayedProjects.size} tone={delayedProjects.size ? 'danger' : 'success'} hint={`${delayed.length} milestones delayed`} />
            <StatCard label="Milestone achievement" value={formatPct(msAchievement, 0)} progress={msAchievement} />
            <StatCard label="High / critical risks" value={highRisks.length} tone={highRisks.length ? 'warning' : 'success'} />
            <StatCard label="Open change requests" value={openCrs.length} hint={`Cost impact ${formatIDRCompact(sum(openCrs, (c) => c.costImpact))}`} />
          </StatGrid>
        </div>
        <div>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><CircleDollarSign className="size-4" /> Budget & cost</h2>
          <StatGrid cols={6}>
            <StatCard label="Approved budget (RAB)" value={formatIDRCompact(totalBudget)} hint={`${withBudget.length} projects`} />
            <StatCard label="Actual cost" value={formatIDRCompact(totalActual)} hint="approved & paid expenses" />
            <StatCard label="Budget utilization" value={formatPct(utilization, 0)} progress={utilization} hint={`Remaining ${formatIDRCompact(totalBudget - totalActual)}`} />
            <StatCard label="Over-budget projects" value={overBudget.length} tone={overBudget.length ? 'danger' : 'success'} hint={overBudget.map((r) => r.project.code).join(', ') || 'none'} />
            <StatCard label="Expenses awaiting approval" value={pendingExpenses.length} hint={formatIDRCompact(sum(pendingExpenses, (e) => e.amount))} tone={pendingExpenses.length ? 'warning' : 'default'} />
            <StatCard label="Pending approvals" value={pendingApprovals.length} hint={`${pendingBudgets.length} budget(s) waiting`} />
          </StatGrid>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Section title="Budget (RAB) vs actual cost per project" description="Active approved budget vs approved & paid expenses" className="lg:col-span-2">
            <Legend items={[{ label: 'Budget (RAB)', color: CHART_COLORS[0] }, { label: 'Actual cost', color: CHART_COLORS[3] }]} />
            <div className="mt-3 h-64">
              <ResponsiveContainer>
                <BarChart data={costChart}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="name" {...axisProps} />
                  <YAxis {...axisProps} tickFormatter={moneyTick} width={56} />
                  <Tooltip content={<ChartTooltip format={(v) => formatIDRCompact(v)} />} />
                  <Bar dataKey="Budget (RAB)" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Actual cost" fill={CHART_COLORS[3]} radius={[4, 4, 0, 0]} />
                </BarChart>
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

        <Section title={`Monthly project spend (${TODAY.slice(0, 4)})`} description="Approved & paid expenses, all projects">
          <div className="h-48">
            <ResponsiveContainer>
              <BarChart data={monthly}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="month" {...axisProps} />
                <YAxis {...axisProps} tickFormatter={moneyTick} width={56} />
                <Tooltip content={<ChartTooltip format={(v) => formatIDRCompact(v)} />} />
                <Bar dataKey="Spend" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>

        <Section title="Project health" description="Progress, budget burn, risks and delays per project" actions={<Link className="text-xs text-primary hover:underline" to="/app/projects">View portfolio</Link>}>
          <DataTable data={rows} columns={cols} hideSearch pageSize={8} onRowClick={(r) => navigate({ to: '/app/projects/$projectId', params: { projectId: r.project.id } })} />
        </Section>
        <p className="text-xs text-muted-foreground">
          Report principles: period = YTD {TODAY.slice(0, 4)}; sources = approved budgets (RAB), approved/paid expenses, milestones and risk register; owner = Director; refreshed on every change. Amounts in IDR.
        </p>
      </div>
    </>
  )
}
