import { createFileRoute } from '@tanstack/react-router'
import { CrudTable } from '@/components/common/crud'
import { right } from '@/components/common/data-table'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { formatDate, formatIDR, formatIDRCompact, sum } from '@/lib/format'
import { useNames } from '@/lib/lookups'
import { hasRole, useSession } from '@/lib/session'

export const Route = createFileRoute('/app/people/training')({ component: TrainingPage })

function TrainingPage() {
  const names = useNames()
  const { session } = useSession()
  const trainings = useList('trainings').data
  const employees = useList('employees').data
  const canEdit = hasRole(session, 'HR', 'Director', 'Department Head')
  const totalHours = sum(trainings.filter((t) => t.status === 'Completed'), (t) => t.durationHours * t.participantIds.length)

  return (
    <>
      <PageHeader title="Training & Development" description="Plan and track training programs linked to competency gaps." />
      <StatGrid cols={4}>
        <StatCard label="Programs" value={trainings.length} hint={`${trainings.filter((t) => t.status === 'Planned').length} planned`} />
        <StatCard label="Learning hours delivered" value={totalHours} />
        <StatCard label="Avg hours / employee" value={(totalHours / Math.max(1, employees.length)).toFixed(1)} />
        <StatCard label="Training spend" value={formatIDRCompact(sum(trainings, (t) => t.cost))} />
      </StatGrid>
      <div className="mt-6">
        <CrudTable
          collection="trainings"
          entityName="Training"
          canCreate={canEdit}
          canEdit={canEdit}
          canDelete={canEdit}
          filter={session?.role === 'Employee' ? (t) => t.participantIds.includes(session.employeeId ?? '') : undefined}
          filters={[{ id: 'status', label: 'Status' }]}
          defaults={{ status: 'Planned', participantIds: [], durationHours: 8, cost: 0 }}
          columns={[
            { id: 'title', header: 'Program', accessorFn: (r) => r.title, cell: ({ row }) => <div><div className="font-medium">{row.original.title}</div><div className="text-xs text-muted-foreground">{row.original.provider}</div></div> },
            { id: 'competency', header: 'Competency', accessorFn: (r) => names.competency(r.competencyId) },
            { id: 'date', header: 'Start', accessorFn: (r) => r.startDate, cell: ({ getValue }) => formatDate(getValue()) },
            { id: 'hours', header: 'Hours', accessorFn: (r) => r.durationHours, ...right },
            { id: 'participants', header: 'Participants', accessorFn: (r) => r.participantIds.map((p) => names.employee(p)).join(', '), cell: ({ row }) => <span className="line-clamp-1 max-w-64 text-xs">{row.original.participantIds.map((p) => names.employee(p).split(' ')[0]).join(', ')}</span> },
            { id: 'cost', header: 'Cost', accessorFn: (r) => r.cost, ...right, cell: ({ getValue }) => formatIDR(getValue()) },
            { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
          ]}
          fields={[
            { name: 'title', label: 'Program title', required: true, full: true },
            { name: 'provider', label: 'Provider', required: true },
            { name: 'competencyId', label: 'Competency developed', type: 'select', options: names.options.competencies },
            { name: 'startDate', label: 'Start date', type: 'date', required: true },
            { name: 'durationHours', label: 'Duration (hours)', type: 'number', min: 1 },
            { name: 'cost', label: 'Cost', type: 'money' },
            { name: 'status', label: 'Status', type: 'select', options: ['Planned', 'Ongoing', 'Completed', 'Cancelled'] },
            { name: 'participantIds', label: 'Participants', type: 'multiselect', options: names.options.employees },
          ]}
        />
      </div>
    </>
  )
}
