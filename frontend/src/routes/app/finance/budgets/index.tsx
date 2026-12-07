import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { Meter, PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { activeBudget, budgetTotal, projectFinancials } from '@/lib/calc'
import { formatIDRCompact, formatPct, sum } from '@/lib/format'
import { useFinanceCtx, useNames } from '@/lib/lookups'
import type { Project } from '@/lib/types'
import { useWorkspaceConfig } from '@/lib/workspace-config'

export const Route = createFileRoute('/app/finance/budgets/')({ component: Budgets })

function Budgets() {
  const ctx = useFinanceCtx()
  const names = useNames()
  const navigate = useNavigate()
  const budgets = useList('budgets').data
  const cfg = useWorkspaceConfig()
  const withContracts = cfg.has('/app/projects/contracts')
  const rows = ctx.projects
    .filter((p) => p.status !== 'Cancelled')
    .map((p) => {
      const act = activeBudget(p.id, budgets)
      const latest = budgets.filter((b) => b.projectId === p.id).sort((a, b) => b.version - a.version)[0]
      const f = projectFinancials(p, ctx)
      return { p, act, latest, f, versions: budgets.filter((b) => b.projectId === p.id).length }
    })
  type R = (typeof rows)[number]
  const cols: Columns<R> = [
    { id: 'project', header: 'Project', accessorFn: (r) => r.p.name, cell: ({ row }) => <div className="max-w-64"><div className="truncate font-medium">{row.original.p.name}</div><div className="text-xs text-muted-foreground">{row.original.p.code} · PM {names.employee(row.original.p.pmId)}</div></div> },
    ...(!withContracts ? [] : ([{ id: 'contract', header: 'Contract value', accessorFn: (r) => r.f.contractValue, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) }] satisfies Columns<R>)),
    { id: 'budget', header: 'Approved budget', accessorFn: (r) => budgetTotal(r.act), ...right, cell: ({ row }) => (row.original.act ? <span>{formatIDRCompact(budgetTotal(row.original.act))} <span className="text-xs text-muted-foreground">v{row.original.act.version}</span></span> : '—') },
    ...(!withContracts ? [] : ([{ id: 'pct', header: 'Budget / contract', accessorFn: (r) => (r.f.contractValue ? (budgetTotal(r.act) / r.f.contractValue) * 100 : 0), ...right, cell: ({ getValue }) => formatPct(getValue(), 0) }] satisfies Columns<R>)),
    { id: 'actual', header: 'Actual cost', accessorFn: (r) => r.f.directCost, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'util', header: 'Utilization', accessorFn: (r) => r.f.budgetUtilization, cell: ({ row }) => (row.original.act ? <div className="w-32"><Meter value={row.original.f.directCost} max={row.original.f.budget} /></div> : '—') },
    { id: 'variance', header: 'Variance', accessorFn: (r) => r.f.budgetVariance, ...right, cell: ({ row }) => (row.original.act ? <span className={row.original.f.budgetVariance < 0 ? 'text-destructive' : ''}>{formatIDRCompact(row.original.f.budgetVariance)}</span> : '—') },
    { id: 'status', header: 'Latest version', accessorFn: (r) => r.latest?.status ?? 'No budget', cell: ({ row }) => (row.original.latest ? <span className="inline-flex items-center gap-1.5"><span className="text-xs text-muted-foreground">v{row.original.latest.version}</span><StatusBadge status={row.original.latest.status} /></span> : <StatusBadge status="No budget" tone="neutral" />) },
  ]
  const approved = rows.filter((r) => r.act)
  return (
    <>
      <PageHeader title="Project Budgets (RAB)" description="Budget per project by cost category with PIC, period, approval (PM prepares → Finance reviews → Director approves) and version history for revisions." />
      <StatGrid cols={4}>
        <StatCard label="Total approved budget" value={formatIDRCompact(sum(approved, (r) => budgetTotal(r.act)))} />
        <StatCard label="Actual cost to date" value={formatIDRCompact(sum(approved, (r) => r.f.directCost))} />
        <StatCard label="Pending approval" value={budgets.filter((b) => b.status === 'Pending Approval').length} tone="warning" />
        <StatCard label="Over budget" value={approved.filter((r) => r.f.budgetVariance < 0).length} tone="danger" />
      </StatGrid>
      <div className="mt-6">
        <DataTable data={rows} columns={cols} filters={[{ id: 'status', label: 'Status' }]} onRowClick={(r) => navigate({ to: '/app/finance/budgets/$projectId', params: { projectId: (r.p as Project).id } })} />
      </div>
    </>
  )
}
