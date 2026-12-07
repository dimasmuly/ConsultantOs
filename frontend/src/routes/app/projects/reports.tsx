import { createFileRoute } from '@tanstack/react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge, riskLabel } from '@/components/common/status-badge'
import { CHART_COLORS, ChartTooltip, Legend, axisProps, gridProps } from '@/components/common/charts'
import { useList } from '@/lib/api'
import { projectFinancials } from '@/lib/calc'
import { TODAY, formatPct, sum } from '@/lib/format'
import { useFinanceCtx } from '@/lib/lookups'

export const Route = createFileRoute('/app/projects/reports')({ component: ProjectReports })

function ProjectReports() {
  const ctx = useFinanceCtx()
  const milestones = useList('milestones').data
  const tasks = useList('tasks').data
  const deliverables = useList('deliverables').data
  const risks = useList('risksIssues').data
  const evaluations = useList('evaluations').data

  const rows = ctx.projects
    .filter((p) => !['Draft', 'Proposed', 'Cancelled'].includes(p.status))
    .map((p) => {
      const ms = milestones.filter((m) => m.projectId === p.id)
      const due = ms.filter((m) => m.dueDate <= TODAY)
      const ts = tasks.filter((t) => t.projectId === p.id)
      const dl = deliverables.filter((d) => d.projectId === p.id && ['Accepted', 'Client Revision Required', 'Rejected'].includes(d.status))
      const rk = risks.filter((r) => r.projectId === p.id && r.status !== 'Closed')
      const maxRisk = rk.reduce((a, r) => Math.max(a, r.impact * r.likelihood), 0)
      const f = projectFinancials(p, ctx)
      const plannedHours = sum(ctx.members.filter((m) => m.projectId === p.id), (m) => m.allocation) * 0.4 * 4
      const fb = evaluations.flatMap((e) => e.projectFeedback.filter((x) => x.projectId === p.id))
      return {
        p,
        completion: p.progress,
        onTime: due.length ? (due.filter((m) => m.status === 'Completed').length / due.length) * 100 : 100,
        milestone: ms.length ? (ms.filter((m) => m.status === 'Completed').length / ms.length) * 100 : 0,
        task: ts.length ? (ts.filter((t) => t.status === 'Done').length / ts.length) * 100 : 0,
        acceptance: dl.length ? (dl.filter((d) => d.status === 'Accepted').length / dl.length) * 100 : NaN,
        budget: f.budgetUtilization,
        costVariance: f.budget ? ((f.budget * (p.progress / 100) - f.directCost) / Math.max(1, f.budget)) * 100 : NaN,
        utilization: plannedHours ? Math.min(150, (f.approvedHours / (plannedHours * 4)) * 100) : 0,
        risk: maxRisk ? riskLabel(Math.floor(Math.sqrt(maxRisk)), Math.ceil(maxRisk / Math.floor(Math.sqrt(maxRisk)))) : 'Low',
        satisfaction: fb.length ? sum(fb, (x) => x.rating) / fb.length : NaN,
      }
    })
  type R = (typeof rows)[number]
  const pct = (v: number) => (Number.isFinite(v) ? formatPct(v, 0) : '—')
  const cols: Columns<R> = [
    { id: 'p', header: 'Project', accessorFn: (r) => r.p.code, cell: ({ row }) => <div className="max-w-56"><div className="truncate font-medium">{row.original.p.name}</div><div className="text-xs text-muted-foreground">{row.original.p.code}</div></div> },
    { id: 'status', header: 'Status', accessorFn: (r) => r.p.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
    { id: 'completion', header: 'Completion', accessorFn: (r) => r.completion, ...right, cell: ({ getValue }) => pct(getValue()) },
    { id: 'onTime', header: 'On-time delivery', accessorFn: (r) => r.onTime, ...right, cell: ({ getValue }) => pct(getValue()) },
    { id: 'milestone', header: 'Milestone ach.', accessorFn: (r) => r.milestone, ...right, cell: ({ getValue }) => pct(getValue()) },
    { id: 'task', header: 'Task completion', accessorFn: (r) => r.task, ...right, cell: ({ getValue }) => pct(getValue()) },
    { id: 'acceptance', header: 'Deliverable acc.', accessorFn: (r) => r.acceptance, ...right, cell: ({ getValue }) => pct(getValue()) },
    { id: 'budget', header: 'Budget util.', accessorFn: (r) => r.budget, ...right, cell: ({ getValue }) => pct(getValue()) },
    { id: 'cv', header: 'Cost variance', accessorFn: (r) => r.costVariance, ...right, cell: ({ getValue }) => <span className={getValue() < 0 ? 'text-destructive' : 'text-success'}>{pct(getValue())}</span> },
    { id: 'risk', header: 'Risk level', accessorFn: (r) => r.risk, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
    { id: 'csat', header: 'Satisfaction', accessorFn: (r) => r.satisfaction, ...right, cell: ({ getValue }) => (Number.isFinite(getValue()) ? getValue().toFixed(1) : '—') },
  ]
  const avg = (k: keyof R) => {
    const v = rows.map((r) => r[k] as number).filter(Number.isFinite)
    return v.length ? sum(v, (x) => x) / v.length : 0
  }
  const chart = rows.map((r) => ({ name: r.p.code.replace('PRJ-', ''), Progress: r.completion, 'Budget used': Math.round(r.budget) }))

  return (
    <>
      <PageHeader title="Project Reporting" description="Project KPIs: completion, on-time delivery, milestone achievement, task completion, deliverable acceptance, budget utilization, cost variance, resource utilization, risk level and client satisfaction." />
      <StatGrid cols={5}>
        <StatCard label="Avg completion" value={formatPct(avg('completion'), 0)} />
        <StatCard label="On-time delivery rate" value={formatPct(avg('onTime'), 0)} />
        <StatCard label="Task completion rate" value={formatPct(avg('task'), 0)} />
        <StatCard label="Deliverable acceptance" value={formatPct(avg('acceptance'), 0)} />
        <StatCard label="Avg budget utilization" value={formatPct(avg('budget'), 0)} />
      </StatGrid>
      <Section title="Progress vs budget burn" description="Budget burn well above progress signals a cost overrun risk" className="mt-4">
        <Legend items={[{ label: 'Progress', color: CHART_COLORS[0] }, { label: 'Budget used', color: CHART_COLORS[3] }]} />
        <div className="mt-3 h-60">
          <ResponsiveContainer>
            <BarChart data={chart}>
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="name" {...axisProps} />
              <YAxis {...axisProps} width={32} tickFormatter={(v) => `${v}%`} />
              <Tooltip content={<ChartTooltip format={(v) => `${v}%`} />} />
              <Bar dataKey="Progress" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Budget used" fill={CHART_COLORS[3]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>
      <Section title="Project KPI scorecard" className="mt-4">
        <DataTable data={rows} columns={cols} hideSearch />
      </Section>
    </>
  )
}
