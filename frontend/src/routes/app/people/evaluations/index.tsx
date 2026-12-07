import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { addMonths, endOfMonth, format, parseISO } from 'date-fns'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { PageHeader, Person, StatCard, StatGrid, WorkflowSteps } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList, useMutations } from '@/lib/api'
import { evaluationScore, ratingLabel } from '@/lib/calc'
import { db } from '@/lib/mock/db'
import { useNames } from '@/lib/lookups'
import { hasRole, useWorkspace } from '@/lib/session'
import type { Evaluation, EvaluationPeriod } from '@/lib/types'
import { useInvalidate } from '@/lib/api'

export const Route = createFileRoute('/app/people/evaluations/')({ component: Evaluations })

const PERIOD_FLOW: EvaluationPeriod['status'][] = ['Draft', 'Open', 'In Review', 'Validated', 'Published']

function Evaluations() {
  const session = useWorkspace()
  const names = useNames()
  const navigate = useNavigate()
  const invalidate = useInvalidate()
  const periods = useList('evaluationPeriods').data.slice().sort((a, b) => b.startDate.localeCompare(a.startDate))
  const evaluations = useList('evaluations').data
  const employees = useList('employees').data
  const periodM = useMutations('evaluationPeriods')
  const [periodId, setPeriodId] = useState<string>()
  const period = periods.find((p) => p.id === periodId) ?? periods.find((p) => p.status !== 'Published') ?? periods[0]
  const isHR = hasRole(session, 'HR', 'Director')

  let rows = evaluations.filter((e) => e.periodId === period?.id)
  if (session.role === 'Employee') rows = rows.filter((e) => e.employeeId === session.employeeId)
  else if (session.role === 'Department Head' || session.role === 'Project Manager')
    rows = rows.filter((e) => e.employeeId === session.employeeId || employees.find((x) => x.id === e.employeeId)?.managerId === session.employeeId || e.projectFeedback.some((f) => f.pmId === session.employeeId) || session.role === 'Project Manager')

  const all = evaluations.filter((e) => e.periodId === period?.id)
  const count = (s: Evaluation['status'][]) => all.filter((e) => s.includes(e.status)).length

  const advance = () => {
    if (!period) return
    const idx = PERIOD_FLOW.indexOf(period.status)
    const next = PERIOD_FLOW[idx + 1]
    if (!next) return
    if (next === 'Validated') for (const e of all.filter((x) => x.status === 'Manager Reviewed')) db.update('evaluations', e.id, { status: 'HR Validated', finalScore: evaluationScore(e) })
    if (next === 'Published') for (const e of all.filter((x) => x.status === 'HR Validated')) db.update('evaluations', e.id, { status: 'Published' })
    periodM.update(period.id, { status: next }, `Period moved to ${next}`)
    invalidate()
  }

  const openNext = () => {
    const last = periods[0]
    const start = addMonths(parseISO(last.startDate), 1)
    const p = db.insert('evaluationPeriods', { name: format(start, 'MMMM yyyy'), startDate: format(start, 'yyyy-MM-dd'), endDate: format(endOfMonth(start), 'yyyy-MM-dd'), status: 'Open' })
    const pks = db.list('positionKpis')
    for (const e of employees.filter((x) => x.status === 'Active' && x.managerId)) {
      db.insert('evaluations', {
        periodId: p.id,
        employeeId: e.id,
        evaluatorId: e.managerId,
        status: 'Not Started',
        items: pks.filter((k) => k.positionId === e.positionId).map((k) => ({ kpiId: k.kpiId, weight: k.weight, target: k.target })),
        projectFeedback: [],
      })
    }
    toast.success(`${p.name} opened`, { description: 'Evaluation forms created from position KPI configuration.' })
    setPeriodId(p.id)
    invalidate()
  }

  const columns: Columns<Evaluation> = [
    { id: 'employee', header: 'Employee', accessorFn: (r) => names.employee(r.employeeId), cell: ({ row }) => <Person name={names.employee(row.original.employeeId)} sub={names.position(employees.find((e) => e.id === row.original.employeeId)?.positionId)} /> },
    { id: 'department', header: 'Department', accessorFn: (r) => names.department(employees.find((e) => e.id === r.employeeId)?.departmentId) },
    { id: 'evaluator', header: 'Direct manager', accessorFn: (r) => names.employee(r.evaluatorId) },
    { id: 'pm', header: 'Project feedback', accessorFn: (r) => r.projectFeedback.length, cell: ({ row }) => (row.original.projectFeedback.length ? `${row.original.projectFeedback.length} PM review` : <span className="text-muted-foreground">—</span>) },
    { id: 'self', header: 'Self score', accessorFn: (r) => evaluationScore(r, 'self') ?? -1, ...right, cell: ({ row }) => evaluationScore(row.original, 'self')?.toFixed(2) ?? '—' },
    { id: 'score', header: 'Final score', accessorFn: (r) => evaluationScore(r) ?? -1, ...right, cell: ({ row }) => <span className="font-semibold">{evaluationScore(row.original)?.toFixed(2) ?? '—'}</span> },
    { id: 'rating', header: 'Rating', accessorFn: (r) => ratingLabel(evaluationScore(r)) },
    { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
  ]

  return (
    <>
      <PageHeader
        title="Performance Evaluation"
        description="Monthly evaluation cycle: HR opens period → employee submits achievements & evidence → direct manager reviews → PM gives project feedback → HR validates → results published."
        actions={
          <>
            <Select value={period?.id} onValueChange={setPeriodId}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {periods.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isHR && period && period.status !== 'Published' && (
              <Button variant="outline" onClick={advance}>
                Move to {PERIOD_FLOW[PERIOD_FLOW.indexOf(period.status) + 1]}
              </Button>
            )}
            {isHR && periods[0]?.status === 'Published' && (
              <Button onClick={openNext}>
                <Plus /> Open next period
              </Button>
            )}
          </>
        }
      />
      {period && (
        <div className="mb-4">
          <WorkflowSteps steps={PERIOD_FLOW} current={PERIOD_FLOW.indexOf(period.status)} />
        </div>
      )}
      <StatGrid cols={5}>
        <StatCard label="Forms" value={all.length} />
        <StatCard label="Not started" value={count(['Not Started'])} tone={count(['Not Started']) ? 'warning' : 'default'} />
        <StatCard label="Submitted by employee" value={count(['Submitted'])} />
        <StatCard label="Reviewed by manager" value={count(['Manager Reviewed', 'HR Validated'])} />
        <StatCard label="Published" value={count(['Published'])} tone="success" progress={all.length ? (count(['Published']) / all.length) * 100 : 0} />
      </StatGrid>
      <div className="mt-6">
        <DataTable
          data={rows}
          columns={columns}
          filters={[{ id: 'department', label: 'Department' }, { id: 'status', label: 'Status' }, { id: 'rating', label: 'Rating' }]}
          onRowClick={(r) => navigate({ to: '/app/people/evaluations/$evaluationId', params: { evaluationId: r.id } })}
          searchPlaceholder="Search employee…"
        />
      </div>
    </>
  )
}
