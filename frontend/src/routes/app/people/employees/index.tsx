import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CrudTable } from '@/components/common/crud'
import { right, type Columns } from '@/components/common/data-table'
import { PageHeader, Person, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { allocationStatus, currentAllocation } from '@/lib/calc'
import { formatDate, formatIDR } from '@/lib/format'
import { useNames, useSettings } from '@/lib/lookups'
import { hasRole, useSession } from '@/lib/session'
import type { Employee } from '@/lib/types'

export const Route = createFileRoute('/app/people/employees/')({ component: Employees })

function Employees() {
  const names = useNames()
  const navigate = useNavigate()
  const { session } = useSession()
  const settings = useSettings()
  const employees = useList('employees').data
  const members = useList('projectMembers').data
  const projects = useList('projects').data
  const canSeeRate = hasRole(session, 'Director', 'Finance', 'HR')

  const columns: Columns<Employee> = [
    { id: 'name', header: 'Employee', accessorFn: (r) => r.name, cell: ({ row }) => <Person name={row.original.name} sub={row.original.employeeNo} /> },
    { id: 'position', header: 'Position', accessorFn: (r) => names.position(r.positionId) },
    { id: 'department', header: 'Department', accessorFn: (r) => names.department(r.departmentId) },
    { id: 'manager', header: 'Direct manager', accessorFn: (r) => names.employee(r.managerId) },
    {
      id: 'allocation',
      header: 'Allocation',
      accessorFn: (r) => currentAllocation(r.id, members, projects),
      cell: ({ getValue }) => (
        <span className="inline-flex items-center gap-2 tabular-nums">
          {getValue()}% <StatusBadge status={allocationStatus(getValue(), settings)} />
        </span>
      ),
    },
    { id: 'type', header: 'Type', accessorFn: (r) => r.employmentType },
    { id: 'joinDate', header: 'Joined', accessorFn: (r) => r.joinDate, cell: ({ getValue }) => formatDate(getValue()) },
    ...(canSeeRate ? [{ id: 'rate', header: 'Cost rate / h', accessorFn: (r: Employee) => r.hourlyCostRate, ...right, cell: ({ getValue }: { getValue: () => number }) => formatIDR(getValue()) }] : []),
    { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
  ]

  return (
    <>
      <PageHeader title="Employee Management" description="Employee master data, reporting lines and allocation. Internal cost rate is set by Finance and is not the employee's net salary." />
      <StatGrid cols={4}>
        <StatCard label="Active employees" value={employees.filter((e) => e.status === 'Active').length} />
        <StatCard label="Permanent / contract" value={`${employees.filter((e) => e.employmentType === 'Permanent').length} / ${employees.filter((e) => e.employmentType !== 'Permanent').length}`} />
        <StatCard label="Overallocated" value={employees.filter((e) => allocationStatus(currentAllocation(e.id, members, projects), settings) === 'Overallocated').length} tone="warning" />
        <StatCard label="Without manager" value={employees.filter((e) => !e.managerId).length} hint="Top of hierarchy" />
      </StatGrid>
      <div className="mt-6">
        <CrudTable
          collection="employees"
          entityName="Employee"
          columns={columns}
          filters={[{ id: 'department', label: 'Department' }, { id: 'status', label: 'Status' }, { id: 'type', label: 'Type' }]}
          onRowClick={(r) => navigate({ to: '/app/people/employees/$employeeId', params: { employeeId: r.id } })}
          canDelete={hasRole(session, 'HR', 'Workspace Admin')}
          canCreate={hasRole(session, 'HR', 'Workspace Admin', 'Director')}
          defaults={{ status: 'Active', employmentType: 'Permanent', hourlyCostRate: 120_000 }}
          fields={[
            { name: 'name', label: 'Full name', required: true },
            { name: 'employeeNo', label: 'Employee no.', required: true },
            { name: 'email', label: 'Email', type: 'email', required: true },
            { name: 'phone', label: 'Phone' },
            { name: 'departmentId', label: 'Department', type: 'select', options: names.options.departments, required: true },
            { name: 'positionId', label: 'Position', type: 'select', options: names.options.positions, required: true },
            { name: 'managerId', label: 'Direct manager (functional)', type: 'select', options: names.options.employees },
            { name: 'joinDate', label: 'Join date', type: 'date', required: true },
            { name: 'employmentType', label: 'Employment type', type: 'select', options: ['Permanent', 'Contract', 'Intern'] },
            { name: 'status', label: 'Status', type: 'select', options: ['Active', 'On Leave', 'Resigned'] },
            { name: 'hourlyCostRate', label: 'Internal hourly cost rate', type: 'money', help: 'Set by Finance — used for labor cost' },
          ]}
        />
      </div>
    </>
  )
}
