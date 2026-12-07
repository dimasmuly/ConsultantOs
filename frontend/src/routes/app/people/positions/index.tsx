import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CrudTable } from '@/components/common/crud'
import { PageHeader } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { useNames } from '@/lib/lookups'
import { hasRole, useSession } from '@/lib/session'

export const Route = createFileRoute('/app/people/positions/')({ component: Positions })

function Positions() {
  const names = useNames()
  const navigate = useNavigate()
  const { session } = useSession()
  const employees = useList('employees').data
  const positionKpis = useList('positionKpis').data
  const canEdit = hasRole(session, 'HR', 'Director', 'Workspace Admin')

  return (
    <>
      <PageHeader title="Positions & Job Descriptions" description="Every position has a title, department, direct superior, purpose, responsibilities, authority, competencies, KPIs and working relationships." />
      <CrudTable
        collection="positions"
        entityName="Position"
        canCreate={canEdit}
        canEdit={canEdit}
        canDelete={canEdit}
        onRowClick={(r) => navigate({ to: '/app/people/positions/$positionId', params: { positionId: r.id } })}
        filters={[{ id: 'department', label: 'Department' }, { id: 'level', label: 'Level' }]}
        defaults={{ responsibilities: [], authorities: [], competencyIds: [], level: 'Staff' }}
        columns={[
          { id: 'title', header: 'Position', accessorFn: (r) => r.title, cell: ({ row }) => <span className="font-medium">{row.original.title}</span> },
          { id: 'department', header: 'Department', accessorFn: (r) => names.department(r.departmentId) },
          { id: 'level', header: 'Level', accessorFn: (r) => r.level, cell: ({ getValue }) => <StatusBadge status={getValue()} tone="primary" /> },
          { id: 'reportsTo', header: 'Reports to', accessorFn: (r) => names.position(r.reportsToId) },
          { id: 'holders', header: 'Holders', accessorFn: (r) => employees.filter((e) => e.positionId === r.id).length },
          { id: 'kpis', header: 'KPIs', accessorFn: (r) => positionKpis.filter((k) => k.positionId === r.id).length },
        ]}
        fields={[
          { name: 'title', label: 'Position title', required: true },
          { name: 'departmentId', label: 'Department', type: 'select', options: names.options.departments, required: true },
          { name: 'reportsToId', label: 'Direct superior (position)', type: 'select', options: names.options.positions },
          { name: 'level', label: 'Level', type: 'select', options: ['Executive', 'Manager', 'Lead', 'Senior', 'Staff', 'Junior'] },
          { name: 'purpose', label: 'Job purpose', type: 'textarea', required: true },
          { name: 'responsibilities', label: 'Responsibilities', type: 'lines' },
          { name: 'authorities', label: 'Authority', type: 'lines' },
          { name: 'competencyIds', label: 'Required competencies', type: 'multiselect', options: names.options.competencies },
          { name: 'relations', label: 'Working relationships', type: 'textarea' },
        ]}
      />
    </>
  )
}
