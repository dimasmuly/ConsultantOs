import { createFileRoute } from '@tanstack/react-router'
import { CrudTable } from '@/components/common/crud'
import { right } from '@/components/common/data-table'
import { PageHeader } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { invoiceOutstanding } from '@/lib/calc'
import { formatIDRCompact, sum } from '@/lib/format'
import { hasRole, useSession } from '@/lib/session'

export const Route = createFileRoute('/app/projects/clients')({ component: Clients })

function Clients() {
  const { session } = useSession()
  const projects = useList('projects').data
  const contracts = useList('contracts').data
  const invoices = useList('invoices').data
  const payments = useList('payments').data
  const canEdit = hasRole(session, 'Director', 'Business Development', 'Project Manager', 'Finance')
  return (
    <>
      <PageHeader title="Client Management" description="Clients of your consulting company (not to be confused with ConsultingOS SaaS customers)." />
      <CrudTable
        collection="clients"
        entityName="Client"
        canCreate={canEdit}
        canEdit={canEdit}
        canDelete={hasRole(session, 'Director')}
        filters={[{ id: 'industry', label: 'Industry' }, { id: 'status', label: 'Status' }]}
        defaults={{ status: 'Active' }}
        columns={[
          { id: 'name', header: 'Client', accessorFn: (r) => r.name, cell: ({ row }) => <div><div className="font-medium">{row.original.name}</div><div className="text-xs text-muted-foreground">{row.original.address}</div></div> },
          { id: 'industry', header: 'Industry', accessorFn: (r) => r.industry },
          { id: 'contact', header: 'Contact', accessorFn: (r) => r.contactName, cell: ({ row }) => <div className="text-xs"><div>{row.original.contactName}</div><div className="text-muted-foreground">{row.original.contactEmail}</div></div> },
          { id: 'projects', header: 'Projects', accessorFn: (r) => projects.filter((p) => p.clientId === r.id).length, ...right },
          { id: 'value', header: 'Contract value', accessorFn: (r) => sum(contracts.filter((c) => c.clientId === r.id), (c) => c.value), ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
          { id: 'ar', header: 'Receivable', accessorFn: (r) => sum(invoices.filter((i) => i.clientId === r.id), (i) => invoiceOutstanding(i, payments)), ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
          { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
        ]}
        fields={[
          { name: 'name', label: 'Company name', required: true, full: true },
          { name: 'industry', label: 'Industry', required: true },
          { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Prospect', 'Inactive'] },
          { name: 'address', label: 'Address', full: true },
          { name: 'contactName', label: 'Contact person', required: true },
          { name: 'contactEmail', label: 'Contact email', type: 'email' },
          { name: 'phone', label: 'Phone' },
        ]}
      />
    </>
  )
}
