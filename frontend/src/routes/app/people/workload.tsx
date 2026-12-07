import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { Meter, PageHeader, Person, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { allocationStatus, currentAllocation } from '@/lib/calc'
import { TODAY, sum } from '@/lib/format'
import { useNames, useSettings } from '@/lib/lookups'
import type { Employee } from '@/lib/types'
import { useWorkspaceConfig } from '@/lib/workspace-config'

export const Route = createFileRoute('/app/people/workload')({ component: Workload })

function Workload() {
  const names = useNames()
  const settings = useSettings()
  const navigate = useNavigate()
  const employees = useList('employees').data
  const members = useList('projectMembers').data
  const projects = useList('projects').data
  const tasks = useList('tasks').data
  const timesheets = useList('timesheets').data
  const withHours = useWorkspaceConfig().has('/app/projects/timesheets')

  const rows = employees
    .filter((e) => e.status === 'Active')
    .map((e) => {
      const alloc = currentAllocation(e.id, members, projects)
      const open = tasks.filter((t) => t.assigneeId === e.id && t.status !== 'Done')
      const hours = sum(timesheets.filter((t) => t.employeeId === e.id && t.date >= '2026-10-26' && t.date <= TODAY), (t) => t.hours)
      const activeProjects = members.filter((m) => m.employeeId === e.id && m.allocation > 0 && m.endDate >= TODAY && m.startDate <= TODAY).length
      return { e, alloc, status: allocationStatus(alloc, settings), open: open.length, overdue: open.filter((t) => t.dueDate < TODAY).length, hours, avgWeek: hours / 4, activeProjects }
    })
  type R = (typeof rows)[number]

  const columns: Columns<R> = [
    { id: 'name', header: 'Employee', accessorFn: (r) => r.e.name, cell: ({ row }) => <Person name={row.original.e.name} sub={names.position(row.original.e.positionId)} /> },
    { id: 'department', header: 'Department', accessorFn: (r) => names.department(r.e.departmentId) },
    { id: 'projects', header: 'Active projects', accessorFn: (r) => r.activeProjects, ...right },
    { id: 'alloc', header: 'Allocation', accessorFn: (r) => r.alloc, cell: ({ getValue }) => <div className="w-36"><Meter value={getValue()} max={100} /></div> },
    { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
    { id: 'open', header: 'Open tasks', accessorFn: (r) => r.open, ...right },
    { id: 'overdue', header: 'Overdue', accessorFn: (r) => r.overdue, ...right, cell: ({ getValue }) => <span className={getValue() ? 'text-destructive' : ''}>{getValue()}</span> },
    ...(!withHours ? [] : ([{ id: 'hours', header: 'Avg h / week (4w)', accessorFn: (r) => r.avgWeek, ...right, cell: ({ getValue }) => getValue().toFixed(1) }] satisfies Columns<R>)),
  ]

  const count = (s: string) => rows.filter((r) => r.status === s).length
  return (
    <>
      <PageHeader title="Employee Workload" description={`Allocation bands: 0–${settings?.allocationAvailableMax ?? 79}% Available · up to ${settings?.allocationOptimalMax ?? 100}% Optimal / Fully allocated · above = Overallocated (configurable in Business Policies).`} />
      <StatGrid cols={4}>
        <StatCard label="Available" value={count('Available')} hint="Capacity for new work" />
        <StatCard label="Optimal / fully allocated" value={count('Optimal')} tone="success" />
        <StatCard label="Overallocated" value={count('Overallocated')} tone="danger" />
        <StatCard label="Avg allocation" value={`${Math.round(sum(rows, (r) => r.alloc) / Math.max(1, rows.length))}%`} />
      </StatGrid>
      <div className="mt-6">
        <DataTable
          data={rows}
          columns={columns}
          filters={[{ id: 'department', label: 'Department' }, { id: 'status', label: 'Status' }]}
          initialSort={[{ id: 'alloc', desc: true }]}
          onRowClick={(r: R) => navigate({ to: '/app/people/employees/$employeeId', params: { employeeId: (r.e as Employee).id } })}
        />
      </div>
    </>
  )
}
