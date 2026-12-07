import { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { LayoutGrid, List } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { CrudTable } from '@/components/common/crud'
import { Meter, PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { TODAY, formatDate, formatIDRCompact } from '@/lib/format'
import { useNames } from '@/lib/lookups'
import { hasRole, useSession } from '@/lib/session'
import { PROJECT_STATUSES } from '@/lib/types'
import { activeBudget, budgetTotal } from '@/lib/calc'
import { useWorkspaceConfig } from '@/lib/workspace-config'
import type { Columns } from '@/components/common/data-table'
import type { FieldConfig } from '@/components/common/form-dialog'
import type { Project } from '@/lib/types'

export const Route = createFileRoute('/app/projects/')({ component: Portfolio })

function Portfolio() {
  const names = useNames()
  const navigate = useNavigate()
  const { session } = useSession()
  const projects = useList('projects').data
  const contracts = useList('contracts').data
  const milestones = useList('milestones').data
  const budgets = useList('budgets').data
  const employees = useList('employees').data
  const cfg = useWorkspaceConfig()
  // which project attributes this workspace uses — all driven by its configuration
  const withClients = cfg.has('/app/projects/clients')
  const withContracts = cfg.has('/app/projects/contracts')
  const withLocation = cfg.projectLocation
  const withUnits = cfg.projectUnits
  const members = useList('projectMembers').data
  const [view, setView] = useState<'table' | 'board'>('table')
  const canCreate = hasRole(session, 'Director', 'Project Manager', 'Department Head', 'Business Development')

  const visible =
    session?.role === 'Employee' ? projects.filter((p) => members.some((m) => m.projectId === p.id && m.employeeId === session.employeeId)) : session?.role === 'Project Manager' ? projects : projects
  const value = (pid: string) => contracts.find((c) => c.id === projects.find((p) => p.id === pid)?.contractId)?.value ?? 0
  const rab = (pid: string) => budgetTotal(activeBudget(pid, budgets))
  /** Projects are valued by contract value when contracts are used, otherwise by approved budget (RAB). */
  const worth = (pid: string) => (withContracts ? value(pid) : rab(pid))
  const sponsorDefault = employees.find((e) => e.status === 'Active' && !e.managerId)?.id ?? employees[0]?.id
  const delayed = (pid: string) => milestones.some((m) => m.projectId === pid && m.status === 'Delayed')

  return (
    <>
      <PageHeader
        title="Project Portfolio"
        description={`All projects from ${cfg.lifecycle[0] ?? 'initiation'} to ${cfg.lifecycle[cfg.lifecycle.length - 1] ?? 'closure'}. Completed (work done) and Closed (administration closed) are tracked separately.`}
        actions={
          <div className="flex rounded-lg border p-0.5">
            <Button size="sm" variant={view === 'table' ? 'secondary' : 'ghost'} onClick={() => setView('table')} aria-label="Table view">
              <List />
            </Button>
            <Button size="sm" variant={view === 'board' ? 'secondary' : 'ghost'} onClick={() => setView('board')} aria-label="Board view">
              <LayoutGrid />
            </Button>
          </div>
        }
      />
      <StatGrid cols={5}>
        <StatCard label="Projects" value={visible.length} />
        <StatCard label="In progress" value={visible.filter((p) => p.status === 'In Progress').length} />
        <StatCard label="Planning / pipeline" value={visible.filter((p) => ['Draft', 'Proposed', 'Approved', 'Planning'].includes(p.status)).length} />
        <StatCard label="With delayed milestone" value={visible.filter((p) => delayed(p.id)).length} tone="warning" />
        {withContracts ? (
          <StatCard label="Portfolio contract value" value={formatIDRCompact(visible.reduce((a, p) => a + value(p.id), 0))} />
        ) : (
          <StatCard label="Approved budget (RAB)" value={formatIDRCompact(visible.reduce((a, p) => a + rab(p.id), 0))} hint={withUnits ? `${visible.reduce((a, p) => a + (p.units ?? 0), 0)} units` : undefined} />
        )}
      </StatGrid>
      <div className="mt-6">
        {view === 'table' ? (
          <CrudTable
            collection="projects"
            entityName="Project"
            data={visible}
            canCreate={canCreate}
            canEdit={canCreate}
            canDelete={hasRole(session, 'Director')}
            onRowClick={(r) => navigate({ to: '/app/projects/$projectId', params: { projectId: r.id } })}
            filters={[
              { id: 'status', label: 'Status' },
              ...(withClients ? [{ id: 'client', label: 'Client' }] : []),
              ...(withLocation ? [{ id: 'location', label: 'Location' }] : []),
              { id: 'pm', label: 'PM' },
              { id: 'category', label: 'Category' },
            ]}
            defaults={{ status: 'Draft', progress: 0, priority: 'Medium', lifecycleStage: 1, sponsorId: sponsorDefault, startDate: TODAY, endDate: TODAY, clientId: '', ...(withUnits ? { units: 0 } : {}) }}
            beforeSave={(v, ex) =>
              ({
                ...v,
                progress: Number(v.progress ?? ex?.progress ?? 0),
                clientId: String(v.clientId ?? ex?.clientId ?? ''),
                ...(withUnits ? { units: Number(v.units ?? ex?.units ?? 0) } : {}),
                ...(ex ? {} : { lifecycleStage: 1 }),
              }) as never
            }
            columns={[
              { id: 'name', header: 'Project', accessorFn: (r) => r.name, cell: ({ row }) => <div className="max-w-72"><div className="truncate font-medium">{row.original.name}</div><div className="text-xs text-muted-foreground">{row.original.code}</div></div> },
              ...(withClients ? ([{ id: 'client', header: 'Client', accessorFn: (r) => names.client(r.clientId) }] satisfies Columns<Project>) : []),
              ...(withLocation ? ([{ id: 'location', header: 'Location', accessorFn: (r) => r.location ?? '—' }] satisfies Columns<Project>) : []),
              ...(withUnits ? ([{ id: 'units', header: 'Units', accessorFn: (r) => r.units ?? 0, meta: { align: 'right' } }] satisfies Columns<Project>) : []),
              { id: 'category', header: 'Category', accessorFn: (r) => r.category },
              { id: 'pm', header: 'PM', accessorFn: (r) => names.employee(r.pmId) },
              { id: 'schedule', header: 'Schedule', accessorFn: (r) => r.endDate, cell: ({ row }) => <span className="text-xs whitespace-nowrap">{formatDate(row.original.startDate, 'MMM yy')} – {formatDate(row.original.endDate, 'MMM yy')}</span> },
              { id: 'value', header: withContracts ? 'Contract value' : 'Budget (RAB)', accessorFn: (r) => worth(r.id), meta: { align: 'right' }, cell: ({ getValue }) => formatIDRCompact(getValue()) },
              { id: 'progress', header: 'Progress', accessorFn: (r) => r.progress, cell: ({ getValue }) => <div className="w-28"><Meter value={getValue()} tone="primary" /></div> },
              { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ row }) => <span className="inline-flex items-center gap-1"><StatusBadge status={row.original.status} />{delayed(row.original.id) && <StatusBadge status="Delayed" />}</span> },
            ]}
            fields={[
              { name: 'name', label: 'Project name', required: true, full: true },
              { name: 'code', label: 'Project number', required: true },
              { name: 'category', label: 'Category', type: 'select', options: cfg.projectCategories },
              ...(withClients ? ([{ name: 'clientId', label: 'Client', type: 'select', options: names.options.clients, required: true }] satisfies FieldConfig[]) : []),
              ...(withContracts ? ([{ name: 'contractId', label: 'Contract', type: 'select', options: names.options.contracts }] satisfies FieldConfig[]) : []),
              ...(withLocation ? ([{ name: 'location', label: 'Location', placeholder: 'e.g. Jl. Raya Parung, Bogor', required: true }] satisfies FieldConfig[]) : []),
              ...(withUnits ? ([{ name: 'units', label: 'Number of units', type: 'number', min: 0 }] satisfies FieldConfig[]) : []),
              { name: 'pmId', label: 'Project Manager', type: 'select', options: names.options.employees, required: true },
              { name: 'sponsorId', label: 'Project Sponsor', type: 'select', options: names.options.employees },
              { name: 'startDate', label: 'Start date', type: 'date', required: true },
              { name: 'endDate', label: 'End date', type: 'date', required: true },
              { name: 'status', label: 'Status', type: 'select', options: PROJECT_STATUSES },
              { name: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High'] },
              { name: 'progress', label: 'Progress (%)', type: 'percent', min: 0, max: 100 },
              { name: 'scope', label: 'Scope of work', type: 'textarea' },
            ]}
          />
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-3">
            {PROJECT_STATUSES.map((s) => {
              const items = visible.filter((p) => p.status === s)
              return (
                <div key={s} className="flex w-64 shrink-0 flex-col gap-2">
                  <div className="flex items-center justify-between px-1">
                    <StatusBadge status={s} />
                    <span className="text-xs text-muted-foreground">{items.length}</span>
                  </div>
                  <div className="flex min-h-24 flex-col gap-2 rounded-lg bg-muted/40 p-2">
                    {items.map((p) => (
                      <Link key={p.id} to="/app/projects/$projectId" params={{ projectId: p.id }}>
                        <Card size="sm" className="transition-shadow hover:shadow-md">
                          <CardContent className="flex flex-col gap-2">
                            <div className="text-xs text-muted-foreground">{p.code}</div>
                            <div className="text-sm leading-snug font-medium">{p.name}</div>
                            <div className="text-xs text-muted-foreground">{[withClients && names.client(p.clientId), withLocation && p.location, withUnits && `${p.units ?? 0} units`].filter(Boolean).join(' · ') || p.category}</div>
                            <Meter value={p.progress} tone="primary" />
                            <div className="flex justify-between text-xs">
                              <span>{names.employee(p.pmId)}</span>
                              <span className="font-medium">{formatIDRCompact(worth(p.id))}</span>
                            </div>
                          </CardContent>
                        </Card>
                      </Link>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
