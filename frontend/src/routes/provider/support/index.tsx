import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { DataTable, type Columns } from '@/components/common/data-table'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useSaas } from '@/features/saas'
import { formatDate } from '@/lib/format'
import type { SupportTicket } from '@/lib/types'

export const Route = createFileRoute('/provider/support/')({ component: SupportDesk })

function SupportDesk() {
  const s = useSaas()
  const navigate = useNavigate()
  const rows = s.tickets.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const cols: Columns<SupportTicket> = [
    { id: 'number', header: 'Ticket', accessorFn: (r) => r.number, cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> },
    { id: 'subject', header: 'Subject', accessorFn: (r) => r.subject, cell: ({ row }) => <div className="max-w-80"><div className="truncate font-medium">{row.original.subject}</div><div className="text-xs text-muted-foreground">{s.customerName(row.original.customerId)} · {row.original.reporter}</div></div> },
    { id: 'category', header: 'Category', accessorFn: (r) => r.category },
    { id: 'priority', header: 'Priority', accessorFn: (r) => r.priority, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
    { id: 'assignee', header: 'Assignee', accessorFn: (r) => r.assignee },
    { id: 'updated', header: 'Updated', accessorFn: (r) => r.updatedAt, cell: ({ getValue }) => formatDate(getValue(), 'd MMM HH:mm') },
    { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
  ]
  const count = (st: string[]) => rows.filter((t) => st.includes(t.status)).length
  return (
    <>
      <PageHeader title="Customer Support" description="Support tickets, issues, product guidance, feature requests and feedback from customer workspaces." />
      <StatGrid cols={4}>
        <StatCard label="Open" value={count(['Open'])} tone="warning" />
        <StatCard label="In progress" value={count(['In Progress'])} />
        <StatCard label="Waiting for customer" value={count(['Waiting for Customer'])} />
        <StatCard label="Resolved / closed" value={count(['Resolved', 'Closed'])} tone="success" />
      </StatGrid>
      <div className="mt-6">
        <DataTable data={rows} columns={cols} filters={[{ id: 'status', label: 'Status' }, { id: 'priority', label: 'Priority' }, { id: 'category', label: 'Category' }]} onRowClick={(r) => navigate({ to: '/provider/support/$ticketId', params: { ticketId: r.id } })} />
      </div>
    </>
  )
}
