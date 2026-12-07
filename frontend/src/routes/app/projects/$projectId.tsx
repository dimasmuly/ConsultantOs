import { useState, type ReactNode } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ChevronDown, ChevronRight, Flag, Layers, Plus, Receipt, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { FormDialog } from '@/components/common/form-dialog'
import { DetailList, EmptyState, Meter, PageHeader, Person, Section, StatCard, StatGrid, WorkflowSteps } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { ChangeRequestsTable, CommunicationsTable, DeliverablesTable, RisksTable } from '@/features/project-modules'
import { useInvalidate, useList, useMutations, useRecord } from '@/lib/api'
import { activeBudget, budgetTotal, invoiceDisplayStatus, invoiceTotal, projectFinancials } from '@/lib/calc'
import { TODAY, formatDate, formatIDR, formatIDRCompact, formatPct, sum } from '@/lib/format'
import { useFinanceCtx, useNames } from '@/lib/lookups'
import { hasRole, useWorkspace } from '@/lib/session'
import { PROJECT_STATUSES, type ProjectMember, type Task } from '@/lib/types'
import { STEPS, submitApproval } from '@/lib/workflows'
import { cn } from '@/lib/utils'
import { useWorkspaceConfig } from '@/lib/workspace-config'
import { isCountedExpense } from '@/lib/calc'

export const Route = createFileRoute('/app/projects/$projectId')({ component: ProjectDetail })

function ProjectDetail() {
  const { projectId } = Route.useParams()
  const session = useWorkspace()
  const names = useNames()
  const ctx = useFinanceCtx()
  const { data: p } = useRecord('projects', projectId)
  const contract = useList('contracts').data.find((c) => c.id === p?.contractId)
  const phases = useList('phases').data.filter((x) => x.projectId === projectId).sort((a, b) => a.order - b.order)
  const milestones = useList('milestones').data.filter((x) => x.projectId === projectId)
  const tasks = useList('tasks').data.filter((x) => x.projectId === projectId)
  const deliverables = useList('deliverables').data.filter((x) => x.projectId === projectId)
  const risks = useList('risksIssues').data.filter((x) => x.projectId === projectId && x.status !== 'Closed')
  const projM = useMutations('projects')
  const canManage = hasRole(session, 'Director', 'Project Manager', 'Department Head')
  const cfg = useWorkspaceConfig()
  const lifecycle = cfg.lifecycle
  // tabs, cards and fields follow the modules switched on for this workspace
  const on = {
    clients: cfg.has('/app/projects/clients'),
    contracts: cfg.has('/app/projects/contracts'),
    deliverables: cfg.has('/app/projects/deliverables'),
    comms: cfg.has('/app/projects/communications'),
    billing: cfg.has('/app/finance/invoices'),
    revenue: cfg.has('/app/finance/revenue') || cfg.has('/app/finance/profitability'),
  }

  if (!p) return <EmptyState title="Project not found" />
  const f = projectFinancials(p, ctx)
  const doneTasks = tasks.filter((t) => t.status === 'Done').length
  const dueMs = milestones.filter((m) => m.dueDate <= TODAY)
  const accepted = deliverables.filter((d) => d.status === 'Accepted').length

  return (
    <>
      <PageHeader
        back={{ to: '/app/projects', label: 'Project Portfolio' }}
        title={p.name}
        description={[p.code, on.clients && names.client(p.clientId), cfg.projectLocation && p.location, cfg.projectUnits && `${p.units ?? 0} units`, p.category].filter(Boolean).join(' · ')}
        meta={
          <>
            <StatusBadge status={p.status} />
            <StatusBadge status={`${p.priority} priority`} tone={p.priority === 'High' ? 'danger' : 'neutral'} />
            {milestones.some((m) => m.status === 'Delayed') && <StatusBadge status="Delayed" />}
          </>
        }
        actions={
          canManage && (
            <Select value={p.status} onValueChange={(v) => projM.update(p.id, { status: v as never }, `Status changed to ${v}`)}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        }
      />
      <div className="mb-4 overflow-x-auto">
        <WorkflowSteps steps={lifecycle} current={Math.min(p.lifecycleStage, lifecycle.length) - 1} />
      </div>
      <StatGrid cols={6}>
        <StatCard label="Progress" value={`${p.progress}%`} progress={p.progress} />
        <StatCard label="Tasks done" value={`${doneTasks}/${tasks.length}`} />
        <StatCard label="Milestones on time" value={dueMs.length ? formatPct((dueMs.filter((m) => m.status === 'Completed').length / dueMs.length) * 100, 0) : '—'} />
        {!on.deliverables ? (
          <StatCard label="Open risks / issues" value={risks.length} tone={risks.some((r) => r.impact * r.likelihood >= 12) ? 'warning' : 'default'} hint={`${risks.filter((r) => r.impact * r.likelihood >= 12).length} high / critical`} />
        ) : (
          <StatCard label="Deliverables accepted" value={`${accepted}/${deliverables.length}`} />
        )}
        <StatCard label="Budget used" value={f.budget ? formatPct(f.budgetUtilization, 0) : '—'} progress={f.budgetUtilization} tone={f.budgetUtilization > p.progress + 15 ? 'warning' : 'default'} hint={f.budget ? `${formatIDRCompact(f.directCost)} of ${formatIDRCompact(f.budget)}` : 'No approved budget'} />
        {!on.revenue ? (
          <StatCard label="Remaining budget" value={f.budget ? formatIDRCompact(f.budget - f.directCost) : '—'} tone={f.budget && f.directCost > f.budget ? 'danger' : 'success'} hint={f.budget && f.directCost > f.budget ? 'Over budget' : 'Budget (RAB) − actual cost'} />
        ) : (
          <StatCard label="Gross margin" value={formatPct(f.grossMargin)} hint={`GP ${formatIDRCompact(f.grossProfit)}`} tone={f.grossMargin < 20 ? 'warning' : 'success'} />
        )}
      </StatGrid>

      <Tabs defaultValue="overview" className="mt-6">
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="plan">Plan & tasks</TabsTrigger>
            <TabsTrigger value="team">Team</TabsTrigger>
            {on.deliverables && <TabsTrigger value="deliverables">Deliverables</TabsTrigger>}
            {on.comms && <TabsTrigger value="comms">Communication</TabsTrigger>}
            <TabsTrigger value="risks">Risks ({risks.length})</TabsTrigger>
            <TabsTrigger value="cr">Change requests</TabsTrigger>
            <TabsTrigger value="finance">{on.billing ? 'Budget & billing' : 'Budget & expenses'}</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="overview" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Section title="Project information" className="lg:col-span-2">
              <DetailList
                items={(
                  [
                    ['Project number', p.code],
                    on.clients && ['Client', names.client(p.clientId)],
                    on.contracts && ['Contract', contract ? <Link to="/app/projects/contracts/$contractId" params={{ contractId: contract.id }} className="text-primary hover:underline">{contract.number}</Link> : 'No contract yet'],
                    on.contracts && ['Contract value', formatIDR(f.contractValue)],
                    cfg.projectLocation && ['Location', p.location ?? '—'],
                    cfg.projectUnits && ['Units', p.units ?? 0],
                    ['Category', p.category],
                    ['Project Manager', names.employee(p.pmId)],
                    ['Project Sponsor', names.employee(p.sponsorId)],
                    ['Schedule', `${formatDate(p.startDate)} – ${formatDate(p.endDate)}`],
                    ['Approved budget (RAB)', f.budget ? formatIDR(f.budget) : '—'],
                    ['Actual cost', formatIDR(f.directCost)],
                  ] as ([string, ReactNode] | false)[]
                ).filter((x): x is [string, ReactNode] => !!x)}
              />
              <h4 className="mt-4 mb-1 text-xs font-semibold text-muted-foreground uppercase">Scope</h4>
              <p className="text-sm">{p.scope}</p>
              {canManage && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted-foreground">Update progress:</span>
                  {[10, 25, 50, 75, 90, 100].map((v) => (
                    <Button key={v} size="xs" variant={p.progress === v ? 'default' : 'outline'} onClick={() => projM.update(p.id, { progress: v }, 'Progress updated')}>
                      {v}%
                    </Button>
                  ))}
                  <span className="ml-2 text-xs text-muted-foreground">Lifecycle:</span>
                  <Select value={String(p.lifecycleStage)} onValueChange={(v) => projM.update(p.id, { lifecycleStage: Number(v) }, 'Lifecycle stage updated')}>
                    <SelectTrigger size="sm" className="w-52">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {lifecycle.map((l, i) => (
                        <SelectItem key={l} value={String(i + 1)}>
                          {i + 1}. {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </Section>
            <Section title="Milestones">
              {milestones.length === 0 && <p className="text-sm text-muted-foreground">No milestones yet — add them in Plan & tasks.</p>}
              <ul className="flex flex-col gap-2.5">
                {milestones.map((m) => (
                  <li key={m.id} className="flex items-start justify-between gap-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{m.name}</span>
                      <span className="text-xs text-muted-foreground">
                        Due {formatDate(m.dueDate)} {m.billable && '· billing milestone'}
                      </span>
                    </span>
                    <StatusBadge status={m.status} />
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        </TabsContent>
        <TabsContent value="plan" className="mt-4">
          <PlanTree projectId={p.id} phases={phases} milestones={milestones} tasks={tasks} canManage={canManage || session.role === 'Employee'} />
        </TabsContent>
        <TabsContent value="team" className="mt-4">
          <TeamTab projectId={p.id} canManage={canManage} />
        </TabsContent>
        {on.deliverables && (
          <TabsContent value="deliverables" className="mt-4">
            <DeliverablesTable projectId={p.id} />
          </TabsContent>
        )}
        {on.comms && (
          <TabsContent value="comms" className="mt-4">
            <CommunicationsTable projectId={p.id} />
          </TabsContent>
        )}
        <TabsContent value="risks" className="mt-4">
          <RisksTable projectId={p.id} />
        </TabsContent>
        <TabsContent value="cr" className="mt-4">
          <ChangeRequestsTable projectId={p.id} />
        </TabsContent>
        <TabsContent value="finance" className="mt-4">
          {on.billing ? <FinanceTab projectId={p.id} /> : <ExpenseFinanceTab projectId={p.id} canManage={canManage} />}
        </TabsContent>
      </Tabs>
    </>
  )
}

function PlanTree({ projectId, phases, milestones, tasks, canManage }: { projectId: string; phases: ReturnType<typeof useList<'phases'>>['data']; milestones: ReturnType<typeof useList<'milestones'>>['data']; tasks: Task[]; canManage: boolean }) {
  const names = useNames()
  const taskM = useMutations('tasks')
  const msM = useMutations('milestones')
  const phaseM = useMutations('phases')
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [addingPhase, setAddingPhase] = useState(false)
  const [addingMs, setAddingMs] = useState<string | null>(null)
  const nextOrder = phases.reduce((a, ph) => Math.max(a, ph.order), 0) + 1
  const [adding, setAdding] = useState<{ milestoneId: string; parentId?: string } | null>(null)
  const top = (mid: string) => tasks.filter((t) => t.milestoneId === mid && !t.parentId)
  const subs = (tid: string) => tasks.filter((t) => t.parentId === tid)

  const TaskRow = ({ t, depth }: { t: Task; depth: number }) => {
    const children = subs(t.id)
    return (
      <>
        <div className={cn('grid grid-cols-[1fr_auto] items-center gap-2 border-t py-2 text-sm sm:grid-cols-[1fr_150px_110px_100px_auto]', depth && 'bg-muted/20')} style={{ paddingLeft: 12 + depth * 20 }}>
          <span className="min-w-0 truncate">
            {depth > 0 && <span className="mr-1 text-muted-foreground">↳</span>}
            {t.title}
          </span>
          <span className="hidden truncate text-xs text-muted-foreground sm:block">{names.employee(t.assigneeId)}</span>
          <span className={cn('hidden text-xs sm:block', t.dueDate < TODAY && t.status !== 'Done' && 'text-destructive')}>{formatDate(t.dueDate, 'd MMM')}</span>
          <span className="hidden sm:block">
            {canManage ? (
              <Select value={t.status} onValueChange={(v) => taskM.update(t.id, { status: v as Task['status'] }, false)}>
                <SelectTrigger size="sm" className="h-7 w-28 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {['To Do', 'In Progress', 'In Review', 'Done', 'Blocked'].map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <StatusBadge status={t.status} />
            )}
          </span>
          {canManage && depth === 0 ? (
            <Button size="icon-xs" variant="ghost" aria-label="Add subtask" onClick={() => setAdding({ milestoneId: t.milestoneId, parentId: t.id })}>
              <Plus />
            </Button>
          ) : (
            <span />
          )}
        </div>
        {children.map((c) => (
          <TaskRow key={c.id} t={c} depth={depth + 1} />
        ))}
      </>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Structure: Project → Phase → Milestone → Task → Subtask</p>
        {canManage && (
          <Button size="sm" onClick={() => setAddingPhase(true)}>
            <Layers /> Add phase
          </Button>
        )}
      </div>
      {phases.length === 0 && <EmptyState title="No phases yet" description="Break the project into phases, then add milestones and tasks under each phase." />}
      {phases.map((ph) => (
        <div key={ph.id} className="overflow-hidden rounded-lg border">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/50 px-3 py-2">
            <div className="text-sm font-semibold">
              Phase {ph.order}: {ph.name}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {formatDate(ph.startDate, 'd MMM yy')} – {formatDate(ph.endDate, 'd MMM yy')}
              </span>
              {canManage && (
                <Button size="xs" variant="outline" onClick={() => setAddingMs(ph.id)}>
                  <Flag /> Milestone
                </Button>
              )}
            </div>
          </div>
          {!milestones.some((m) => m.phaseId === ph.id) && <p className="border-t px-3 py-2 text-xs text-muted-foreground">No milestones in this phase yet.</p>}
          {milestones
            .filter((m) => m.phaseId === ph.id)
            .map((m) => {
              const t = top(m.id)
              const isOpen = open[m.id] ?? m.status !== 'Completed'
              const done = tasks.filter((x) => x.milestoneId === m.id && x.status === 'Done').length
              const total = tasks.filter((x) => x.milestoneId === m.id).length
              return (
                <div key={m.id} className="border-t">
                  <div className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <button type="button" className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm font-medium" onClick={() => setOpen({ ...open, [m.id]: !isOpen })}>
                      {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                      <span className="truncate">◆ {m.name}</span>
                    </button>
                    <span className="text-xs text-muted-foreground">
                      {done}/{total} tasks · due {formatDate(m.dueDate, 'd MMM yy')}
                    </span>
                    {canManage ? (
                      <Select value={m.status} onValueChange={(v) => msM.update(m.id, { status: v as never }, 'Milestone updated')}>
                        <SelectTrigger size="sm" className="h-7 w-32 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {['Not Started', 'In Progress', 'Completed', 'Delayed'].map((s) => (
                            <SelectItem key={s} value={s}>
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <StatusBadge status={m.status} />
                    )}
                    {canManage && (
                      <Button size="xs" variant="outline" onClick={() => setAdding({ milestoneId: m.id })}>
                        <Plus /> Task
                      </Button>
                    )}
                  </div>
                  {isOpen && t.map((task) => <TaskRow key={task.id} t={task} depth={0} />)}
                </div>
              )
            })}
        </div>
      ))}
      <FormDialog
        open={!!adding}
        onOpenChange={(o) => !o && setAdding(null)}
        title={adding?.parentId ? 'New subtask' : 'New task'}
        fields={[
          { name: 'title', label: 'Title', required: true, full: true },
          { name: 'assigneeId', label: 'Assignee', type: 'select', options: names.options.employees },
          { name: 'dueDate', label: 'Due date', type: 'date', required: true },
          { name: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High'] },
          { name: 'estimateHours', label: 'Estimate (hours)', type: 'number' },
        ]}
        initial={{ priority: 'Medium', estimateHours: 8, dueDate: TODAY }}
        onSubmit={(v) => taskM.create({ ...v, projectId, milestoneId: adding?.milestoneId, parentId: adding?.parentId, status: 'To Do' } as never, 'Task added')}
      />
      <FormDialog
        open={addingPhase}
        onOpenChange={setAddingPhase}
        title="New phase"
        description={`Will be added as Phase ${nextOrder}.`}
        fields={[
          { name: 'name', label: 'Phase name', required: true, full: true, placeholder: 'e.g. Pembangunan Unit Blok C' },
          { name: 'startDate', label: 'Start date', type: 'date', required: true },
          { name: 'endDate', label: 'End date', type: 'date', required: true },
        ]}
        initial={{ startDate: TODAY, endDate: TODAY }}
        onSubmit={(v) => phaseM.create({ ...v, projectId, order: nextOrder } as never, 'Phase added')}
      />
      <FormDialog
        open={!!addingMs}
        onOpenChange={(o) => !o && setAddingMs(null)}
        title="New milestone"
        description={addingMs ? `Phase: ${phases.find((ph) => ph.id === addingMs)?.name ?? ''}` : undefined}
        fields={[
          { name: 'name', label: 'Milestone name', required: true, full: true, placeholder: 'e.g. Struktur atap 40 unit selesai' },
          { name: 'dueDate', label: 'Due date', type: 'date', required: true },
          { name: 'status', label: 'Status', type: 'select', options: ['Not Started', 'In Progress', 'Completed', 'Delayed'] },
          { name: 'billable', label: 'Billing / payment milestone', type: 'switch' },
        ]}
        initial={{ dueDate: TODAY, status: 'Not Started', billable: false }}
        onSubmit={(v) => msM.create({ ...v, projectId, phaseId: addingMs } as never, 'Milestone added')}
      />
    </div>
  )
}

function TeamTab({ projectId, canManage }: { projectId: string; canManage: boolean }) {
  const names = useNames()
  const session = useWorkspace()
  const invalidate = useInvalidate()
  const members = useList('projectMembers').data.filter((m) => m.projectId === projectId)
  const timesheets = useList('timesheets').data.filter((t) => t.projectId === projectId)
  const employees = useList('employees').data
  const memM = useMutations('projectMembers')
  const rrM = useMutations('resourceRequests')
  const [req, setReq] = useState(false)
  const cfg = useWorkspaceConfig()
  const withHours = cfg.has('/app/projects/timesheets')
  const cols: Columns<ProjectMember> = [
    { id: 'name', header: 'Member', accessorFn: (r) => names.employee(r.employeeId), cell: ({ row }) => <Person name={names.employee(row.original.employeeId)} sub={names.position(employees.find((e) => e.id === row.original.employeeId)?.positionId)} /> },
    { id: 'role', header: 'Project role', accessorFn: (r) => r.role },
    { id: 'alloc', header: 'Allocation', accessorFn: (r) => r.allocation, cell: ({ getValue }) => <div className="w-32"><Meter value={getValue()} tone="primary" /></div> },
    { id: 'period', header: 'Period', accessorFn: (r) => r.startDate, cell: ({ row }) => <span className="text-xs">{formatDate(row.original.startDate, 'd MMM yy')} – {formatDate(row.original.endDate, 'd MMM yy')}</span> },
    ...(!withHours ? [] : ([{ id: 'hours', header: 'Approved hours', accessorFn: (r) => sum(timesheets.filter((t) => t.employeeId === r.employeeId && t.status === 'Approved'), (t) => t.hours), ...right }] satisfies Columns<ProjectMember>)),
    ...(canManage
      ? [{ id: 'x', header: '', cell: ({ row }: { row: { original: ProjectMember } }) => <Button size="xs" variant="ghost" onClick={() => memM.remove(row.original.id, 'Member removed')}>Remove</Button> }]
      : []),
  ]
  return (
    <Section
      title="Project team"
      description={`Project Sponsor, Project Manager, ${cfg.teamRoles.join(', ')}. New members go through the resource allocation workflow.`}
      actions={
        canManage && (
          <Button size="sm" onClick={() => setReq(true)}>
            <UserPlus /> Request resource
          </Button>
        )
      }
    >
      <DataTable data={members} columns={cols} hideSearch />
      <FormDialog
        open={req}
        onOpenChange={setReq}
        title="Request resource"
        description="PM request → availability check → Department Head review → assignment confirmed → employee receives assignment."
        fields={[
          { name: 'role', label: 'Project role', type: 'select', options: cfg.teamRoles, required: true },
          { name: 'competencyId', label: 'Required competency', type: 'select', options: names.options.competencies },
          { name: 'allocation', label: 'Allocation (%)', type: 'percent', min: 5, max: 100 },
          { name: 'candidateId', label: 'Proposed candidate', type: 'select', options: names.options.employees },
          { name: 'startDate', label: 'Start', type: 'date', required: true },
          { name: 'endDate', label: 'End', type: 'date', required: true },
          { name: 'note', label: 'Justification', type: 'textarea' },
        ]}
        initial={{ allocation: 50, startDate: TODAY, endDate: TODAY }}
        onSubmit={async (v) => {
          const rr = await rrM.create({ ...v, allocation: Number(v.allocation), projectId, requestedById: session.employeeId, status: 'Pending Review' } as never, 'Resource request submitted')
          submitApproval({ entityType: 'resourceRequest', entityId: rr.id, projectId, title: `Resource request — ${v.role} ${v.allocation}% (${names.projectCode(projectId)})`, requestedById: session.employeeId, steps: STEPS.resourceRequest() })
          invalidate()
        }}
      />
    </Section>
  )
}

function FinanceTab({ projectId }: { projectId: string }) {
  const ctx = useFinanceCtx()
  const names = useNames()
  const p = ctx.projects.find((x) => x.id === projectId)!
  const f = projectFinancials(p, ctx)
  const budget = activeBudget(projectId, ctx.budgets)
  const contract = ctx.contracts.find((c) => c.id === p.contractId)
  const invoices = ctx.invoices.filter((i) => i.projectId === projectId)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section
        title="Budget vs actual by category"
        description={budget ? `Active version v${budget.version} · ${formatIDR(budgetTotal(budget))}` : 'No approved budget'}
        actions={<Link to="/app/finance/budgets/$projectId" params={{ projectId }} className="text-xs text-primary hover:underline">Open budget</Link>}
      >
        <ul className="flex flex-col gap-3">
          {(budget?.lines ?? []).map((l) => {
            const actual = f.costByCategory[l.categoryId] ?? 0
            return (
              <li key={l.categoryId} className="text-sm">
                <div className="flex justify-between">
                  <span>{names.category(l.categoryId)}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {formatIDRCompact(actual)} / {formatIDRCompact(l.amount)}
                  </span>
                </div>
                <Meter value={actual} max={l.amount} />
              </li>
            )
          })}
        </ul>
      </Section>
      <Section title="Billing schedule & invoices" description={contract ? `${contract.number} · ${contract.paymentTerms}` : 'No contract'}>
        <ul className="divide-y text-sm">
          {(contract?.billingSchedule ?? []).map((b) => {
            const inv = invoices.find((i) => i.billingTermId === b.id)
            return (
              <li key={b.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block font-medium">
                    {b.term} · {b.percentage}% — {b.description}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Planned {formatDate(b.plannedDate)} · {formatIDR(b.amount)}
                  </span>
                </span>
                {inv ? (
                  <Link to="/app/finance/invoices/$invoiceId" params={{ invoiceId: inv.id }} className="flex shrink-0 items-center gap-2">
                    <span className="text-xs tabular-nums">{formatIDRCompact(invoiceTotal(inv))}</span>
                    <StatusBadge status={invoiceDisplayStatus(inv, ctx.payments)} />
                  </Link>
                ) : (
                  <StatusBadge status="Not invoiced" tone="neutral" />
                )}
              </li>
            )
          })}
        </ul>
        <DetailList
          cols={2}
          items={[
            ['Recognized revenue', formatIDR(f.recognized)],
            ['Invoiced (excl. VAT)', formatIDR(f.invoiced)],
            ['Collected (excl. VAT)', formatIDR(f.collected)],
            ['Outstanding (incl. VAT)', formatIDR(f.outstanding)],
          ]}
        />
      </Section>
    </div>
  )
}

/** Workspaces without client billing: budget (RAB) vs actual + project expenses. */
function ExpenseFinanceTab({ projectId, canManage }: { projectId: string; canManage: boolean }) {
  const ctx = useFinanceCtx()
  const names = useNames()
  const session = useWorkspace()
  const expM = useMutations('expenses')
  const [adding, setAdding] = useState(false)
  const p = ctx.projects.find((x) => x.id === projectId)!
  const f = projectFinancials(p, ctx)
  const budget = activeBudget(projectId, ctx.budgets)
  const expenses = ctx.expenses.filter((e) => e.projectId === projectId).sort((a, b) => b.date.localeCompare(a.date))
  const pending = expenses.filter((e) => e.status === 'Pending Approval')
  const canAdd = canManage || session.role === 'Employee' || session.role === 'Finance'
  const laborCategory = ctx.costCategories?.find((c) => c.code === 'LAB')?.id
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section
        title="Budget (RAB) vs actual by category"
        description={budget ? `Active version v${budget.version} · ${formatIDR(budgetTotal(budget))}` : 'No approved budget yet'}
        actions={<Link to="/app/finance/budgets/$projectId" params={{ projectId }} className="text-xs text-primary hover:underline">Open budget</Link>}
      >
        {!budget && <EmptyState title="No approved budget" description="Prepare the RAB on the budget page and submit it for approval." />}
        <ul className="flex flex-col gap-3">
          {(budget?.lines ?? []).map((l) => {
            const actual = f.costByCategory[l.categoryId] ?? 0
            return (
              <li key={l.categoryId} className="text-sm">
                <div className="flex justify-between">
                  <span>{names.category(l.categoryId)}</span>
                  <span className={cn('text-xs tabular-nums', actual > l.amount ? 'font-medium text-destructive' : 'text-muted-foreground')}>
                    {formatIDRCompact(actual)} / {formatIDRCompact(l.amount)}
                  </span>
                </div>
                <Meter value={actual} max={l.amount} />
              </li>
            )
          })}
        </ul>
        <DetailList
          cols={2}
          items={[
            ['Approved budget', formatIDR(f.budget)],
            ['Actual cost', formatIDR(f.directCost)],
            ['Remaining', formatIDR(f.budget - f.directCost)],
            ['Awaiting approval', formatIDR(sum(pending, (e) => e.amount))],
          ]}
        />
      </Section>
      <Section
        title="Project expenses"
        description={`${expenses.length} records · ${pending.length} awaiting approval`}
        actions={
          <>
            <Link to="/app/finance/expenses" className="text-xs text-primary hover:underline">All expenses</Link>
            {canAdd && (
              <Button size="sm" onClick={() => setAdding(true)}>
                <Receipt /> Add expense
              </Button>
            )}
          </>
        }
      >
        {expenses.length === 0 && <EmptyState title="No expenses yet" />}
        <ul className="divide-y text-sm">
          {expenses.slice(0, 12).map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block truncate font-medium">{e.description}</span>
                <span className="text-xs text-muted-foreground">
                  {e.number} · {formatDate(e.date)} · {names.category(e.categoryId)}
                  {e.outOfBudget && <span className="text-destructive"> · out of budget</span>}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className={cn('text-xs tabular-nums', !isCountedExpense(e) && 'text-muted-foreground')}>{formatIDRCompact(e.amount)}</span>
                <StatusBadge status={e.status} />
              </span>
            </li>
          ))}
        </ul>
        {expenses.length > 12 && <p className="mt-2 text-xs text-muted-foreground">Showing the latest 12 — see all on the Expenses page.</p>}
      </Section>
      <FormDialog
        open={adding}
        onOpenChange={setAdding}
        title="New project expense"
        description="Saved as Draft. Submit it for approval from the Expenses page (PM → Finance → Director by amount)."
        fields={[
          { name: 'categoryId', label: 'Cost category', type: 'select', options: names.options.categories.filter((c) => c.value !== laborCategory), required: true },
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'amount', label: 'Amount', type: 'money', required: true, min: 1 },
          { name: 'description', label: 'Description', type: 'textarea', required: true },
          { name: 'hasReceipt', label: 'Proof of transaction attached', type: 'switch' },
          { name: 'emergency', label: 'Emergency expense', type: 'switch' },
        ]}
        initial={{ date: TODAY, hasReceipt: true, emergency: false }}
        onSubmit={(v) =>
          expM.create(
            {
              ...v,
              amount: Number(v.amount),
              projectId,
              submittedById: session.employeeId,
              status: 'Draft',
              outOfBudget: false,
              number: `EXP-${TODAY.slice(2, 4)}${TODAY.slice(5, 7)}-${String(ctx.expenses.length + 1).padStart(3, '0')}`,
            } as never,
            'Expense saved as draft',
          )
        }
      />
    </div>
  )
}
