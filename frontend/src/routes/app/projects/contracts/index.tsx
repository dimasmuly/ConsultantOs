import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CrudTable } from '@/components/common/crud'
import { right } from '@/components/common/data-table'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { TODAY, formatDate, formatIDR, formatIDRCompact, sum } from '@/lib/format'
import { useNames } from '@/lib/lookups'
import { hasRole, useSession } from '@/lib/session'

export const Route = createFileRoute('/app/projects/contracts/')({ component: Contracts })

function Contracts() {
  const names = useNames()
  const navigate = useNavigate()
  const { session } = useSession()
  const contracts = useList('contracts').data
  const canEdit = hasRole(session, 'Director', 'Finance', 'Business Development')
  return (
    <>
      <PageHeader title="Contract Management" description="Contract number, client, value, currency, period, scope, payment terms, billing schedule and documents." />
      <StatGrid cols={4}>
        <StatCard label="Active contracts" value={contracts.filter((c) => c.status === 'Active').length} />
        <StatCard label="Active contract value" value={formatIDRCompact(sum(contracts.filter((c) => c.status === 'Active'), (c) => c.value))} />
        <StatCard label="Ending in 60 days" value={contracts.filter((c) => c.status === 'Active' && c.endDate <= '2027-01-22' && c.endDate >= TODAY).length} tone="warning" />
        <StatCard label="Completed" value={contracts.filter((c) => c.status === 'Completed').length} />
      </StatGrid>
      <div className="mt-6">
        <CrudTable
          collection="contracts"
          entityName="Contract"
          canCreate={canEdit}
          canEdit={canEdit}
          canDelete={hasRole(session, 'Director')}
          onRowClick={(r) => navigate({ to: '/app/projects/contracts/$contractId', params: { contractId: r.id } })}
          filters={[{ id: 'client', label: 'Client' }, { id: 'status', label: 'Status' }]}
          defaults={{ currency: 'IDR', status: 'Draft', billingSchedule: [], signDate: TODAY, startDate: TODAY, endDate: TODAY }}
          beforeSave={(v, ex) => ({ ...v, value: Number(v.value), billingSchedule: ex?.billingSchedule ?? [] }) as never}
          columns={[
            { id: 'number', header: 'Contract', accessorFn: (r) => r.number, cell: ({ row }) => <div><div className="font-medium">{row.original.title}</div><div className="font-mono text-xs text-muted-foreground">{row.original.number}</div></div> },
            { id: 'client', header: 'Client', accessorFn: (r) => names.client(r.clientId) },
            { id: 'value', header: 'Value', accessorFn: (r) => r.value, ...right, cell: ({ row }) => `${row.original.currency === 'IDR' ? formatIDR(row.original.value) : `USD ${row.original.value.toLocaleString()}`}` },
            { id: 'period', header: 'Work period', accessorFn: (r) => r.startDate, cell: ({ row }) => <span className="text-xs whitespace-nowrap">{formatDate(row.original.startDate)} – {formatDate(row.original.endDate)}</span> },
            { id: 'terms', header: 'Billing terms', accessorFn: (r) => r.billingSchedule.length, cell: ({ getValue }) => `${getValue()} terms` },
            { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
          ]}
          fields={[
            { name: 'title', label: 'Contract title', required: true, full: true },
            { name: 'number', label: 'Contract number', required: true },
            { name: 'clientId', label: 'Client', type: 'select', options: names.options.clients, required: true },
            { name: 'value', label: 'Contract value', type: 'money', required: true },
            { name: 'currency', label: 'Currency', type: 'select', options: ['IDR', 'USD'] },
            { name: 'signDate', label: 'Sign date', type: 'date' },
            { name: 'status', label: 'Status', type: 'select', options: ['Draft', 'Active', 'Completed', 'Terminated'] },
            { name: 'startDate', label: 'Start of work', type: 'date', required: true },
            { name: 'endDate', label: 'End of work', type: 'date', required: true },
            { name: 'scope', label: 'Scope of work', type: 'textarea' },
            { name: 'paymentTerms', label: 'Payment terms', type: 'textarea' },
          ]}
        />
      </div>
    </>
  )
}
