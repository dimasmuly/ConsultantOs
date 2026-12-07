import { createFileRoute } from '@tanstack/react-router'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CrudTable } from '@/components/common/crud'
import { DataTable, type Columns } from '@/components/common/data-table'
import { DetailList, PageHeader, Person, Section } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { formatDate } from '@/lib/format'
import type { AuditLog } from '@/lib/types'

export const Route = createFileRoute('/provider/admin')({ component: Admin })

function Admin() {
  const logs = useList('auditLogs').data.filter((l) => !l.tenantId).sort((a, b) => b.at.localeCompare(a.at))
  const cols: Columns<AuditLog> = [
    { id: 'at', header: 'Time', accessorFn: (r) => r.at, cell: ({ getValue }) => formatDate(getValue(), 'd MMM yyyy HH:mm') },
    { id: 'actor', header: 'Actor', accessorFn: (r) => r.actor },
    { id: 'action', header: 'Action', accessorFn: (r) => r.action },
    { id: 'entity', header: 'Entity', accessorFn: (r) => r.entity },
  ]
  return (
    <>
      <PageHeader title="SaaS Administration" description="Provider staff, roles, audit trail and platform policies." />
      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Provider staff</TabsTrigger>
          <TabsTrigger value="audit">Audit log</TabsTrigger>
          <TabsTrigger value="policies">Platform policies</TabsTrigger>
        </TabsList>
        <TabsContent value="users" className="mt-4">
          <CrudTable
            collection="platformUsers"
            entityName="Staff user"
            filters={[{ id: 'role', label: 'Role' }]}
            defaults={{ status: 'Active', role: 'Support', lastActive: '' }}
            columns={[
              { id: 'name', header: 'Name', accessorFn: (r) => r.name, cell: ({ row }) => <Person name={row.original.name} sub={row.original.email} /> },
              { id: 'role', header: 'Role', accessorFn: (r) => r.role, cell: ({ getValue }) => <StatusBadge status={getValue()} tone="primary" /> },
              { id: 'last', header: 'Last active', accessorFn: (r) => r.lastActive, cell: ({ getValue }) => (getValue() ? formatDate(getValue(), 'd MMM HH:mm') : '—') },
              { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
            ]}
            fields={[
              { name: 'name', label: 'Name', required: true },
              { name: 'email', label: 'Email', type: 'email', required: true },
              { name: 'role', label: 'Role', type: 'select', options: ['SaaS Admin', 'Sales', 'Customer Success', 'Support', 'SaaS Finance'] },
              { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] },
            ]}
          />
        </TabsContent>
        <TabsContent value="audit" className="mt-4">
          <DataTable data={logs} columns={cols} pageSize={15} />
        </TabsContent>
        <TabsContent value="policies" className="mt-4 grid gap-4 md:grid-cols-2">
          <Section title="Tenant & data policy">
            <DetailList cols={1} items={[['Isolation model', 'Shared database, tenant_id + PostgreSQL Row-Level Security'], ['Data region', 'ap-southeast-3 (Jakarta) — UU PDP'], ['Suspension', 'Read-only access; login banner to Workspace Admin'], ['Data retention after cancellation', '90 days, export available on request (pending final policy)'], ['Provider access to customer data', 'Aggregates only; detailed data only with customer approval']]} />
          </Section>
          <Section title="Commercial policy (open decisions)">
            <DetailList cols={1} items={[['Trial policy', '14 days, one trial per company'], ['Renewal policy', 'Auto-renew, invoice 14 days before due'], ['Cancellation / refund', 'To be decided (PRD §15)'], ['Support SLA', 'To be decided — draft: Urgent 4h, High 1 business day'], ['Enterprise customization', 'Billed as additional services']]} />
          </Section>
        </TabsContent>
      </Tabs>
    </>
  )
}
