import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import { ClipboardCheck, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { FormDialog } from '@/components/common/form-dialog'
import { useWorkspaceConfig } from '@/lib/workspace-config'
import { Meter, PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList, useMutations } from '@/lib/api'
import { allocationStatus, currentAllocation, evaluationScore, ratingLabel } from '@/lib/calc'
import { TODAY, formatDate, formatIDR, sum } from '@/lib/format'
import { useNames, useSettings } from '@/lib/lookups'
import { useWorkspace } from '@/lib/session'

export const Route = createFileRoute('/app/me')({ component: MyWork })

function MyWork() {
  const session = useWorkspace()
  const me = session.employeeId
  const names = useNames()
  const settings = useSettings()
  const tasks = useList('tasks').data
  const members = useList('projectMembers').data
  const projects = useList('projects').data
  const timesheets = useList('timesheets').data
  const evaluations = useList('evaluations').data
  const periods = useList('evaluationPeriods').data
  const expenses = useList('expenses').data
  const approvals = useList('approvals').data
  const taskM = useMutations('tasks')
  const tsM = useMutations('timesheets')
  const [logOpen, setLogOpen] = useState(false)
  const myPositionId = useEmployeePosition(me)
  // without timesheets the workspace logs no hours: show expense actions instead
  const noTimesheets = !useWorkspaceConfig().has('/app/projects/timesheets')

  const myTasks = tasks.filter((t) => t.assigneeId === me && t.status !== 'Done').sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const myMemberships = members.filter((m) => m.employeeId === me && m.endDate >= TODAY && m.allocation > 0)
  const alloc = currentAllocation(me, members, projects)
  const weekStart = startOfWeek(parseISO(TODAY), { weekStartsOn: 1 })
  const days = Array.from({ length: 5 }, (_, i) => format(addDays(weekStart, i - 7), 'yyyy-MM-dd'))
    .concat(Array.from({ length: 5 }, (_, i) => format(addDays(weekStart, i), 'yyyy-MM-dd')))
  const myTs = timesheets.filter((t) => t.employeeId === me && days.includes(t.date))
  const openPeriod = periods.find((p) => p.status === 'Open')
  const myEval = evaluations.find((e) => e.employeeId === me && e.periodId === openPeriod?.id)
  const lastEval = evaluations.filter((e) => e.employeeId === me && e.status === 'Published').sort((a, b) => b.periodId.localeCompare(a.periodId))[0]
  const myExpenses = expenses.filter((e) => e.submittedById === me).slice(0, 5)
  const waiting = approvals.filter((a) => a.status === 'Pending' && a.steps.find((s) => s.status === 'Pending')?.role === session.role)
  const pendingTs = session.role === 'Project Manager' ? timesheets.filter((t) => t.status === 'Submitted' && projects.find((p) => p.id === t.projectId)?.pmId === me) : []

  const myProjectOptions = projects.filter((p) => myMemberships.some((m) => m.projectId === p.id)).map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))

  return (
    <>
      <PageHeader
        title={`Good morning, ${session.userName.split(' ')[0]}`}
        description={`${names.position(myPositionId)} · ${session.role}`}
        actions={
          noTimesheets ? (
            <Button asChild>
              <Link to="/app/finance/expenses">
                <Plus /> Submit expense
              </Link>
            </Button>
          ) : (
            <Button onClick={() => setLogOpen(true)}>
              <Plus /> Log time
            </Button>
          )
        }
      />
      <StatGrid cols={4}>
        <StatCard label="Open tasks" value={myTasks.length} hint={`${myTasks.filter((t) => t.dueDate < TODAY).length} overdue`} tone={myTasks.some((t) => t.dueDate < TODAY) ? 'warning' : 'default'} />
        <StatCard label="My allocation" value={`${alloc}%`} hint={allocationStatus(alloc, settings)} progress={alloc} />
        {noTimesheets ? (
          <StatCard label="My expenses pending" value={expenses.filter((e) => e.submittedById === me && e.status === 'Pending Approval').length} hint={`${expenses.filter((e) => e.submittedById === me && e.status === 'Returned').length} returned`} />
        ) : (
          <StatCard label="Hours this week" value={sum(myTs.filter((t) => t.date >= days[5]), (t) => t.hours)} hint={`Last week ${sum(myTs.filter((t) => t.date < days[5]), (t) => t.hours)} h`} />
        )}
        <StatCard label="Last KPI result" value={lastEval ? (evaluationScore(lastEval) ?? 0).toFixed(2) : '—'} hint={ratingLabel(lastEval ? evaluationScore(lastEval) : undefined)} />
      </StatGrid>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Section title="My tasks" description="Assigned to me across projects" className="lg:col-span-2">
          {myTasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No open tasks.</p>
          ) : (
            <ul className="divide-y">
              {myTasks.slice(0, 10).map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2.5">
                  <Checkbox checked={false} onCheckedChange={() => taskM.update(t.id, { status: 'Done' }, 'Task completed')} aria-label="Mark done" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{t.title}</div>
                    <Link to="/app/projects/$projectId" params={{ projectId: t.projectId }} className="text-xs text-muted-foreground hover:underline">
                      {names.projectCode(t.projectId)} · {names.project(t.projectId)}
                    </Link>
                  </div>
                  <StatusBadge status={t.status} />
                  <span className={`w-20 text-right text-xs tabular-nums ${t.dueDate < TODAY ? 'text-destructive' : 'text-muted-foreground'}`}>{formatDate(t.dueDate, 'd MMM')}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <div className="flex flex-col gap-4">
          <Section title="KPI evaluation" description={openPeriod ? `Period ${openPeriod.name}` : 'No open period'}>
            {myEval ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <StatusBadge status={myEval.status} />
                  <span className="text-xs text-muted-foreground">{myEval.items.length} KPIs</span>
                </div>
                <Button asChild variant={myEval.status === 'Not Started' ? 'default' : 'outline'} size="sm">
                  <Link to="/app/people/evaluations/$evaluationId" params={{ evaluationId: myEval.id }}>
                    <ClipboardCheck /> {myEval.status === 'Not Started' ? 'Fill achievements & evidence' : 'View my evaluation'}
                  </Link>
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing to fill right now.</p>
            )}
          </Section>
          {(waiting.length > 0 || pendingTs.length > 0) && (
            <Section title="Needs my action">
              <ul className="flex flex-col gap-2 text-sm">
                {waiting.length > 0 && (
                  <li className="flex justify-between">
                    <Link to="/app/approvals" className="hover:underline">Approvals waiting</Link>
                    <span className="font-semibold">{waiting.length}</span>
                  </li>
                )}
                {pendingTs.length > 0 && (
                  <li className="flex justify-between">
                    <Link to="/app/projects/timesheets" className="hover:underline">Timesheet entries to approve</Link>
                    <span className="font-semibold">{pendingTs.length}</span>
                  </li>
                )}
              </ul>
            </Section>
          )}
          <Section title="My projects">
            <ul className="flex flex-col gap-3">
              {myMemberships.map((m) => (
                <li key={m.id}>
                  <div className="flex justify-between text-sm">
                    <span className="truncate font-medium">{names.project(m.projectId)}</span>
                    <span className="text-xs text-muted-foreground">{m.role}</span>
                  </div>
                  <Meter value={m.allocation} tone="primary" />
                </li>
              ))}
              {myMemberships.length === 0 && <p className="text-sm text-muted-foreground">Not assigned to a project.</p>}
            </ul>
          </Section>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {!noTimesheets && <Section title="My timesheet — last 2 weeks" actions={<Link to="/app/projects/timesheets" className="text-xs text-primary hover:underline">Open timesheets</Link>}>
          <div className="grid grid-cols-5 gap-1.5 text-center text-xs">
            {days.map((d) => {
              const h = sum(myTs.filter((t) => t.date === d), (t) => t.hours)
              const st = myTs.find((t) => t.date === d)?.status
              return (
                <div key={d} className={`rounded-md border p-2 ${d === TODAY ? 'border-primary' : ''}`}>
                  <div className="text-muted-foreground">{formatDate(d, 'EEE d')}</div>
                  <div className="mt-1 text-base font-semibold tabular-nums">{h || '—'}</div>
                  <div className="truncate text-[10px] text-muted-foreground">{st ?? ''}</div>
                </div>
              )
            })}
          </div>
        </Section>}
        <Section className={noTimesheets ? 'lg:col-span-2' : undefined} title="My recent expenses" actions={<Link to="/app/finance/expenses" className="text-xs text-primary hover:underline">Submit expense</Link>}>
          <ul className="divide-y text-sm">
            {myExpenses.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                <span className="truncate">{e.description}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums">{formatIDR(e.amount)}</span>
                  <StatusBadge status={e.status} />
                </span>
              </li>
            ))}
            {myExpenses.length === 0 && <li className="py-2 text-muted-foreground">No expenses submitted.</li>}
          </ul>
        </Section>
      </div>

      <FormDialog
        open={logOpen}
        onOpenChange={setLogOpen}
        title="Log time"
        description="Daily work log. Approved timesheets become KPI evidence and the basis for labor cost."
        fields={[
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'projectId', label: 'Project', type: 'select', options: [...myProjectOptions, { value: 'internal', label: 'Internal / non-billable' }], required: true },
          { name: 'hours', label: 'Hours', type: 'number', min: 0.5, max: 12 },
          { name: 'description', label: 'Work description', type: 'textarea', required: true },
        ]}
        initial={{ date: TODAY, hours: 8 }}
        onSubmit={(v) => tsM.create({ ...v, employeeId: me, status: 'Draft' } as never, 'Time logged')}
      />
    </>
  )
}

function useEmployeePosition(id: string) {
  const emps = useList('employees').data
  return emps.find((e) => e.id === id)?.positionId
}
