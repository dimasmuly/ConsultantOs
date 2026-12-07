import { createFileRoute } from '@tanstack/react-router'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { PageHeader, Person, Section, StatCard, StatGrid } from '@/components/common/page'
import { CHART_COLORS, ChartTooltip, Legend, axisProps, gridProps } from '@/components/common/charts'
import { useList } from '@/lib/api'
import { evaluationScore, ratingLabel } from '@/lib/calc'
import { sum } from '@/lib/format'
import { useNames } from '@/lib/lookups'

export const Route = createFileRoute('/app/people/reports')({ component: PerformanceReports })

const BANDS = ['Outstanding', 'Exceeds Expectations', 'Meets Expectations', 'Needs Improvement', 'Unsatisfactory']

function PerformanceReports() {
  const names = useNames()
  const periods = useList('evaluationPeriods').data.slice().sort((a, b) => a.startDate.localeCompare(b.startDate))
  const evaluations = useList('evaluations').data
  const employees = useList('employees').data
  const departments = useList('departments').data
  const ecs = useList('employeeCompetencies').data
  const published = periods.filter((p) => p.status === 'Published')
  const last = published[published.length - 1]
  const lastEvals = evaluations.filter((e) => e.periodId === last?.id)

  const depts = departments.filter((d) => employees.some((e) => e.departmentId === d.id && !!e.managerId))
  const trend = published.map((p) => {
    const row: Record<string, number | string> = { period: p.name.slice(0, 3) }
    for (const d of depts.slice(0, 5)) {
      const evs = evaluations.filter((e) => e.periodId === p.id && employees.find((x) => x.id === e.employeeId)?.departmentId === d.id)
      row[d.code] = evs.length ? Math.round((sum(evs, (e) => evaluationScore(e) ?? 0) / evs.length) * 100) / 100 : 0
    }
    return row
  })
  const dist = BANDS.map((b) => ({ band: b.split(' ')[0], count: lastEvals.filter((e) => ratingLabel(evaluationScore(e)) === b).length }))
  const completion = periods.map((p) => {
    const evs = evaluations.filter((e) => e.periodId === p.id)
    return { period: p.name.slice(0, 3), completion: evs.length ? Math.round((evs.filter((e) => e.status !== 'Not Started').length / evs.length) * 100) : 0 }
  })
  const ranking = lastEvals.map((e) => ({ e, score: evaluationScore(e) ?? 0, emp: employees.find((x) => x.id === e.employeeId) })).sort((a, b) => b.score - a.score)
  type R = (typeof ranking)[number]
  const cols: Columns<R> = [
    { id: 'rank', header: '#', cell: ({ row }) => row.index + 1 },
    { id: 'name', header: 'Employee', accessorFn: (r) => r.emp?.name, cell: ({ row }) => <Person name={row.original.emp?.name} sub={names.position(row.original.emp?.positionId)} /> },
    { id: 'dept', header: 'Department', accessorFn: (r) => names.department(r.emp?.departmentId) },
    { id: 'score', header: 'Score', accessorFn: (r) => r.score, ...right, cell: ({ getValue }) => getValue().toFixed(2) },
    { id: 'rating', header: 'Rating', accessorFn: (r) => ratingLabel(r.score) },
  ]
  const gaps = ecs.filter((x) => x.level < x.target)

  return (
    <>
      <PageHeader title="Performance Reporting" description={`People performance analytics · last published period: ${last?.name ?? '—'}`} />
      <StatGrid cols={4}>
        <StatCard label="Average score" value={(sum(lastEvals, (e) => evaluationScore(e) ?? 0) / Math.max(1, lastEvals.length)).toFixed(2)} />
        <StatCard label="Exceeds or better" value={lastEvals.filter((e) => (evaluationScore(e) ?? 0) >= 3.5).length} tone="success" />
        <StatCard label="Needs improvement" value={lastEvals.filter((e) => (evaluationScore(e) ?? 5) < 2.5).length} tone="warning" />
        <StatCard label="Competency gaps" value={gaps.length} hint={`${new Set(gaps.map((g) => g.employeeId)).size} employees`} />
      </StatGrid>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="Department score trend" className="lg:col-span-2">
          <Legend items={depts.slice(0, 5).map((d, i) => ({ label: d.name, color: CHART_COLORS[i] }))} />
          <div className="mt-3 h-60">
            <ResponsiveContainer>
              <LineChart data={trend}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="period" {...axisProps} />
                <YAxis domain={[2, 5]} {...axisProps} width={28} />
                <Tooltip content={<ChartTooltip format={(v) => v.toFixed(2)} />} />
                {depts.slice(0, 5).map((d, i) => (
                  <Line key={d.id} dataKey={d.code} name={d.name} stroke={CHART_COLORS[i]} strokeWidth={2} dot />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Section>
        <Section title="Rating distribution" description={last?.name}>
          <div className="h-60">
            <ResponsiveContainer>
              <BarChart data={dist}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="band" {...axisProps} />
                <YAxis allowDecimals={false} {...axisProps} width={24} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="count" name="Employees" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="Ranking" description={last?.name} className="lg:col-span-2">
          <DataTable data={ranking} columns={cols} hideSearch pageSize={10} />
        </Section>
        <Section title="Evaluation completion">
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={completion}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="period" {...axisProps} />
                <YAxis domain={[0, 100]} {...axisProps} width={32} tickFormatter={(v) => `${v}%`} />
                <Tooltip content={<ChartTooltip format={(v) => `${v}%`} />} />
                <Bar dataKey="completion" name="Completion" fill={CHART_COLORS[1]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>
    </>
  )
}
