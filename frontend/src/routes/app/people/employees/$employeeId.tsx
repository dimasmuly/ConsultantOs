import { createFileRoute, Link } from '@tanstack/react-router'
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DetailList, EmptyState, Meter, PageHeader, Person, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { CHART_COLORS, ChartTooltip, axisProps, gridProps } from '@/components/common/charts'
import { useList, useRecord } from '@/lib/api'
import { allocationStatus, currentAllocation, evaluationScore, ratingLabel } from '@/lib/calc'
import { TODAY, formatDate, formatIDR, sum } from '@/lib/format'
import { useNames, useSettings } from '@/lib/lookups'
import { hasRole, useSession } from '@/lib/session'

export const Route = createFileRoute('/app/people/employees/$employeeId')({ component: EmployeeDetail })

function EmployeeDetail() {
  const { employeeId } = Route.useParams()
  const { data: e } = useRecord('employees', employeeId)
  const names = useNames()
  const settings = useSettings()
  const { session } = useSession()
  const employees = useList('employees').data
  const members = useList('projectMembers').data
  const projects = useList('projects').data
  const evaluations = useList('evaluations').data
  const periods = useList('evaluationPeriods').data
  const ecs = useList('employeeCompetencies').data
  const trainings = useList('trainings').data
  const timesheets = useList('timesheets').data

  if (!e) return <EmptyState title="Employee not found" />
  const alloc = currentAllocation(e.id, members, projects)
  const reports = employees.filter((x) => x.managerId === e.id)
  const myMembers = members.filter((m) => m.employeeId === e.id)
  const evs = evaluations
    .filter((x) => x.employeeId === e.id)
    .map((x) => ({ ...x, period: periods.find((p) => p.id === x.periodId) }))
    .sort((a, b) => (a.period?.startDate ?? '').localeCompare(b.period?.startDate ?? ''))
  const trend = evs.filter((x) => evaluationScore(x) !== undefined).map((x) => ({ period: x.period?.name.slice(0, 3) ?? '', score: evaluationScore(x) }))
  const myTs = timesheets.filter((t) => t.employeeId === e.id && t.date >= '2026-10-01')
  const hours = sum(myTs, (t) => t.hours)
  const approved = sum(myTs.filter((t) => t.status === 'Approved'), (t) => t.hours)

  return (
    <>
      <PageHeader
        back={{ to: '/app/people/employees', label: 'Employees' }}
        title={<Person name={e.name} sub={`${e.employeeNo} · ${names.position(e.positionId)}`} size="md" />}
        meta={
          <>
            <StatusBadge status={e.status} />
            <StatusBadge status={allocationStatus(alloc, settings)} />
          </>
        }
      />
      <StatGrid cols={4}>
        <StatCard label="Current allocation" value={`${alloc}%`} progress={alloc} />
        <StatCard label="Latest KPI score" value={trend.length ? (trend[trend.length - 1].score ?? 0).toFixed(2) : '—'} hint={ratingLabel(trend[trend.length - 1]?.score)} />
        <StatCard label="Hours logged since Oct" value={hours} hint={`${approved} h approved`} />
        <StatCard label="Direct reports" value={reports.length} />
      </StatGrid>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="Profile" className="lg:col-span-1">
          <DetailList
            cols={1}
            items={[
              ['Email', e.email],
              ['Phone', e.phone],
              ['Department', names.department(e.departmentId)],
              ['Position', <Link to="/app/people/positions/$positionId" params={{ positionId: e.positionId }} className="text-primary hover:underline">{names.position(e.positionId)}</Link>],
              ['Direct manager (functional)', names.employee(e.managerId)],
              ['Join date', formatDate(e.joinDate)],
              ['Employment type', e.employmentType],
              ...(hasRole(session, 'Director', 'Finance', 'HR') ? ([['Internal cost rate', `${formatIDR(e.hourlyCostRate)} / hour`]] as [string, string][]) : []),
            ]}
          />
        </Section>
        <Section title="KPI trend" description="Final score per published period (1–5)" className="lg:col-span-2">
          {trend.length ? (
            <div className="h-56">
              <ResponsiveContainer>
                <LineChart data={trend}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="period" {...axisProps} />
                  <YAxis domain={[0, 5]} {...axisProps} width={28} />
                  <Tooltip content={<ChartTooltip format={(v) => v.toFixed(2)} />} />
                  <Line dataKey="score" name="Score" stroke={CHART_COLORS[0]} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No published evaluations yet.</p>
          )}
          <ul className="mt-3 divide-y text-sm">
            {evs.map((x) => (
              <li key={x.id} className="flex items-center justify-between py-2">
                <Link to="/app/people/evaluations/$evaluationId" params={{ evaluationId: x.id }} className="hover:underline">
                  {x.period?.name}
                </Link>
                <span className="flex items-center gap-3">
                  <span className="tabular-nums">{evaluationScore(x)?.toFixed(2) ?? '—'}</span>
                  <StatusBadge status={x.status} />
                </span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="Project assignments" description="Project reporting line (PM gives feedback to functional manager)">
          <ul className="flex flex-col gap-3">
            {myMembers.map((m) => (
              <li key={m.id}>
                <div className="flex justify-between gap-2 text-sm">
                  <Link to="/app/projects/$projectId" params={{ projectId: m.projectId }} className="truncate font-medium hover:underline">
                    {names.project(m.projectId)}
                  </Link>
                  <span className="shrink-0 text-xs text-muted-foreground">{m.endDate < TODAY ? 'ended' : m.role}</span>
                </div>
                <Meter value={m.allocation} tone="primary" />
              </li>
            ))}
            {myMembers.length === 0 && <p className="text-sm text-muted-foreground">No project assignments.</p>}
          </ul>
        </Section>
        <Section title="Competencies" description="Current level vs target (1–5)">
          <ul className="flex flex-col gap-2.5">
            {ecs
              .filter((c) => c.employeeId === e.id)
              .map((c) => (
                <li key={c.id} className="text-sm">
                  <div className="flex justify-between">
                    <span>{names.competency(c.competencyId)}</span>
                    <span className={`tabular-nums ${c.level < c.target ? 'text-warning' : 'text-success'}`}>
                      {c.level} / {c.target}
                    </span>
                  </div>
                  <div className="mt-1 flex gap-1">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= c.level ? 'bg-primary' : i <= c.target ? 'bg-warning/40' : 'bg-muted'}`} />
                    ))}
                  </div>
                </li>
              ))}
          </ul>
        </Section>
        <Section title="Training & development">
          <ul className="divide-y text-sm">
            {trainings
              .filter((t) => t.participantIds.includes(e.id))
              .map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="min-w-0">
                    <span className="block truncate">{t.title}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(t.startDate)} · {t.durationHours} h</span>
                  </span>
                  <StatusBadge status={t.status} />
                </li>
              ))}
          </ul>
          {reports.length > 0 && (
            <>
              <h4 className="mt-4 mb-2 text-xs font-semibold text-muted-foreground">Direct reports</h4>
              <ul className="flex flex-col gap-2">
                {reports.map((r) => (
                  <li key={r.id}>
                    <Link to="/app/people/employees/$employeeId" params={{ employeeId: r.id }} className="hover:underline">
                      <Person name={r.name} sub={names.position(r.positionId)} />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Section>
      </div>
    </>
  )
}
