import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { GitBranch, Plus, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EntityApproval } from '@/components/common/approval-panel'
import { FormDialog } from '@/components/common/form-dialog'
import { EmptyState, Meter, PageHeader, Section, StatCard, StatGrid, WorkflowSteps } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useInvalidate, useList, useMutations } from '@/lib/api'
import { budgetTotal, projectFinancials } from '@/lib/calc'
import { TODAY, formatDate, formatIDR, formatIDRCompact, formatPct } from '@/lib/format'
import { db } from '@/lib/mock/db'
import { useFinanceCtx, useNames } from '@/lib/lookups'
import { hasRole, useWorkspace } from '@/lib/session'
import { STEPS, submitApproval } from '@/lib/workflows'
import { cn } from '@/lib/utils'
import { useWorkspaceConfig } from '@/lib/workspace-config'

export const Route = createFileRoute('/app/finance/budgets/$projectId')({ component: BudgetDetail })

const FLOW = ['PM prepares', 'Finance review', 'Director approval', 'Active version']

function BudgetDetail() {
  const { projectId } = Route.useParams()
  const session = useWorkspace()
  const names = useNames()
  const ctx = useFinanceCtx()
  const invalidate = useInvalidate()
  const categories = useList('costCategories').data
  const versions = useList('budgets').data.filter((b) => b.projectId === projectId).sort((a, b) => b.version - a.version)
  const m = useMutations('budgets')
  const [selected, setSelected] = useState<string>()
  const [revising, setRevising] = useState(false)
  const cfg = useWorkspaceConfig()
  const withContracts = cfg.has('/app/projects/contracts')
  const withLabor = cfg.has('/app/projects/timesheets')
  const project = ctx.projects.find((p) => p.id === projectId)
  if (!project) return <EmptyState title="Project not found" />
  const f = projectFinancials(project, ctx)
  const active = versions.find((v) => v.isActive)
  const current = versions.find((v) => v.id === selected) ?? versions.find((v) => v.status === 'Draft' || v.status === 'Pending Approval') ?? active ?? versions[0]
  const canPrepare = hasRole(session, 'Project Manager', 'Finance', 'Director')
  const editable = current?.status === 'Draft' && canPrepare
  const stage = !current ? 0 : current.status === 'Draft' ? 0 : current.status === 'Pending Approval' ? 1 : current.status === 'Approved' ? 3 : 0

  const createVersion = (reason: string, fromActive: boolean) => {
    const base = fromActive && active ? active.lines.map((l) => ({ ...l })) : categories.map((c) => ({ categoryId: c.id, amount: 0 }))
    const b = db.insert('budgets', { projectId, version: (versions[0]?.version ?? 0) + 1, status: 'Draft', isActive: false, preparedById: session.employeeId, preparedAt: TODAY, reason, lines: base })
    setSelected(b.id)
    invalidate()
    toast.success(`Budget v${b.version} created as draft`)
  }
  const submit = () => {
    if (!current) return
    db.update('budgets', current.id, { status: 'Pending Approval' })
    submitApproval({ entityType: 'budget', entityId: current.id, projectId, title: `Budget v${current.version}${current.version > 1 ? ' (revision)' : ''} — ${project.name}`, amount: budgetTotal(current), requestedById: session.employeeId, steps: STEPS.budget() })
    toast.success('Submitted for approval', { description: 'Finance review → Director approval' })
    invalidate()
  }

  return (
    <>
      <PageHeader
        back={{ to: '/app/finance/budgets', label: 'Project Budgets' }}
        title={`Budget — ${project.name}`}
        description={[project.code, withContracts && `Contract ${formatIDR(f.contractValue)}`, cfg.projectLocation && project.location, cfg.projectUnits && `${project.units ?? 0} units`].filter(Boolean).join(' · ')}
        actions={
          canPrepare && (
            <>
              {!versions.length && (
                <Button onClick={() => createVersion('Initial budget', false)}>
                  <Plus /> Create budget
                </Button>
              )}
              {active && !versions.some((v) => v.status === 'Draft' || v.status === 'Pending Approval') && (
                <Button variant="outline" onClick={() => setRevising(true)}>
                  <GitBranch /> Request revision
                </Button>
              )}
              {editable && (
                <Button onClick={submit} disabled={!current || budgetTotal(current) === 0}>
                  <Send /> Submit for approval
                </Button>
              )}
            </>
          )
        }
      />
      {current && (
        <div className="mb-4">
          <WorkflowSteps steps={FLOW} current={stage} />
        </div>
      )}
      <StatGrid cols={5}>
        <StatCard label="Active budget" value={active ? formatIDRCompact(budgetTotal(active)) : '—'} hint={active ? `v${active.version} approved ${formatDate(active.approvedAt)}` : 'No approved version'} />
        {withContracts ? (
          <StatCard label="Contract − budget" value={active ? formatIDRCompact(f.contractValue - budgetTotal(active)) : '—'} hint={active && f.contractValue ? `${formatPct(((f.contractValue - budgetTotal(active)) / f.contractValue) * 100, 0)} — not yet net profit` : undefined} />
        ) : cfg.projectUnits ? (
          <StatCard label="Cost per unit (budget)" value={active && project.units ? formatIDRCompact(budgetTotal(active) / project.units) : '—'} hint={project.units ? `${project.units} units` : 'Units not set'} />
        ) : (
          <StatCard label="Remaining budget" value={active ? formatIDRCompact(budgetTotal(active) - f.directCost) : '—'} tone={active && f.directCost > budgetTotal(active) ? 'danger' : 'default'} />
        )}
        <StatCard label="Actual cost" value={formatIDRCompact(f.directCost)} hint={!withLabor ? 'Approved & paid expenses' : `Labor ${formatIDRCompact(f.labor)} · expenses ${formatIDRCompact(f.expenses)}`} />
        <StatCard label="Budget utilization" value={formatPct(f.budgetUtilization, 0)} progress={f.budgetUtilization} hint={`Project progress ${project.progress}%`} tone={f.budgetUtilization > project.progress + 15 ? 'warning' : 'default'} />
        <StatCard label="Budget variance" value={formatIDRCompact(f.budgetVariance)} tone={f.budgetVariance < 0 ? 'danger' : 'success'} />
      </StatGrid>

      {!current ? (
        <div className="mt-6">
          <EmptyState title="No budget yet" description="The Project Manager prepares the budget at contract signing or project start." />
        </div>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <Section
            title={`Version ${current.version} · ${current.status}`}
            description={`${current.reason} · prepared by ${names.employee(current.preparedById)} on ${formatDate(current.preparedAt)}`}
            className="lg:col-span-2"
          >
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Planned</TableHead>
                    {active && active.id !== current.id && <TableHead className="text-right">Active (v{active.version})</TableHead>}
                    <TableHead className="text-right">Actual</TableHead>
                    <TableHead className="w-40">Used</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {current.lines.map((l, i) => {
                    const actual = f.costByCategory[l.categoryId] ?? 0
                    const prev = active?.lines.find((x) => x.categoryId === l.categoryId)?.amount ?? 0
                    return (
                      <TableRow key={l.categoryId}>
                        <TableCell className="font-medium">{names.category(l.categoryId)}</TableCell>
                        <TableCell className="text-right">
                          {editable ? (
                            <Input
                              type="number"
                              step={1_000_000}
                              defaultValue={l.amount}
                              className="ml-auto h-8 w-40 text-right"
                              onBlur={(e) => {
                                const lines = current.lines.map((x, j) => (j === i ? { ...x, amount: Number(e.target.value) } : x))
                                m.update(current.id, { lines }, false)
                              }}
                            />
                          ) : (
                            <span className="tabular-nums">{formatIDR(l.amount)}</span>
                          )}
                        </TableCell>
                        {active && active.id !== current.id && (
                          <TableCell className={cn('text-right tabular-nums', prev !== l.amount && 'text-primary')}>{formatIDR(prev)}</TableCell>
                        )}
                        <TableCell className="text-right tabular-nums">{formatIDR(actual)}</TableCell>
                        <TableCell>{l.amount ? <Meter value={actual} max={l.amount} /> : '—'}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell>Total</TableCell>
                    <TableCell className="text-right tabular-nums">{formatIDR(budgetTotal(current))}</TableCell>
                    {active && active.id !== current.id && <TableCell className="text-right tabular-nums">{formatIDR(budgetTotal(active))}</TableCell>}
                    <TableCell className="text-right tabular-nums">{formatIDR(f.directCost)}</TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{!withLabor ? 'Actual = approved & paid project expenses per cost category. Additions above budget (e.g. via change request) require a budget revision.' : 'Labor actual = approved timesheet hours × internal hourly cost rate. Other categories = approved & paid expenses.'}</p>
          </Section>
          <div className="flex flex-col gap-4">
            <Section title="Approval">
              <EntityApproval entityType="budget" entityId={current.id} />
            </Section>
            <Section title="Version history" description="Previous budgets stay available after revision">
              <ul className="flex flex-col gap-1.5">
                {versions.map((v) => (
                  <li key={v.id}>
                    <button type="button" onClick={() => setSelected(v.id)} className={cn('flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm hover:bg-muted', v.id === current.id && 'border-primary bg-primary/5')}>
                      <span>
                        <span className="font-medium">v{v.version}</span> <span className="text-xs text-muted-foreground">{formatIDRCompact(budgetTotal(v))}</span>
                        <span className="block text-xs text-muted-foreground">{v.reason}</span>
                      </span>
                      <StatusBadge status={v.isActive ? 'Active' : v.status} />
                    </button>
                  </li>
                ))}
              </ul>
              <Link to="/app/projects/$projectId" params={{ projectId }} className="mt-3 inline-block text-xs text-primary hover:underline">
                Open project
              </Link>
            </Section>
          </div>
        </div>
      )}
      <FormDialog
        open={revising}
        onOpenChange={setRevising}
        title="Request budget revision"
        description="A new draft version is copied from the active budget. After Finance review and Director approval it becomes the active version."
        fields={[{ name: 'reason', label: 'Reason for revision', type: 'textarea', required: true }]}
        onSubmit={(v) => createVersion(String(v.reason), true)}
      />
    </>
  )
}
