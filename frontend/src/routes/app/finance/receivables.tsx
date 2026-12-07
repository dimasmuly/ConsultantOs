import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { AGING_BUCKETS, agingBucket, invoiceDisplayStatus, invoiceOutstanding, invoicePaid, invoiceTotal } from '@/lib/calc'
import { TODAY, daysBetween, formatDate, formatIDR, formatIDRCompact, sum } from '@/lib/format'
import { useNames } from '@/lib/lookups'
import type { Invoice } from '@/lib/types'

export const Route = createFileRoute('/app/finance/receivables')({ component: Receivables })

function Receivables() {
  const names = useNames()
  const navigate = useNavigate()
  const invoices = useList('invoices').data
  const payments = useList('payments').data
  const clients = useList('clients').data
  const open = invoices.filter((i) => invoiceOutstanding(i, payments) > 0)
  const cols: Columns<Invoice> = [
    { id: 'client', header: 'Client', accessorFn: (r) => names.client(r.clientId) },
    { id: 'number', header: 'Invoice no.', accessorFn: (r) => r.number, cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> },
    { id: 'total', header: 'Invoice value', accessorFn: (r) => invoiceTotal(r), ...right, cell: ({ getValue }) => formatIDR(getValue()) },
    { id: 'paid', header: 'Payments', accessorFn: (r) => invoicePaid(r, payments), ...right, cell: ({ getValue }) => formatIDR(getValue()) },
    { id: 'balance', header: 'Outstanding', accessorFn: (r) => invoiceOutstanding(r, payments), ...right, cell: ({ getValue }) => <span className="font-semibold">{formatIDR(getValue())}</span> },
    { id: 'due', header: 'Due date', accessorFn: (r) => r.dueDate, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'age', header: 'Age (days overdue)', accessorFn: (r) => Math.max(0, daysBetween(r.dueDate, TODAY)), ...right },
    { id: 'bucket', header: 'Aging', accessorFn: (r) => agingBucket(r.dueDate) },
    { id: 'status', header: 'Collection status', accessorFn: (r) => invoiceDisplayStatus(r, payments), cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
  ]
  return (
    <>
      <PageHeader title="Accounts Receivable" description="Client, invoice number, invoice value, payments, outstanding balance, due date, receivable age and collection status." />
      <StatGrid cols={5}>
        {AGING_BUCKETS.map((b, i) => {
          const amt = sum(open.filter((x) => agingBucket(x.dueDate) === b), (x) => invoiceOutstanding(x, payments))
          return <StatCard key={b} label={b} value={formatIDRCompact(amt)} tone={i === 0 ? 'default' : amt ? (i > 1 ? 'danger' : 'warning') : 'default'} />
        })}
      </StatGrid>
      <Section title="Receivable by client" className="mt-4">
        <ul className="divide-y text-sm">
          {clients
            .map((c) => ({ c, amt: sum(open.filter((i) => i.clientId === c.id), (i) => invoiceOutstanding(i, payments)) }))
            .filter((x) => x.amt > 0)
            .sort((a, b) => b.amt - a.amt)
            .map(({ c, amt }) => (
              <li key={c.id} className="flex justify-between py-2">
                <span>{c.name}</span>
                <span className="font-medium tabular-nums">{formatIDR(amt)}</span>
              </li>
            ))}
        </ul>
      </Section>
      <div className="mt-4">
        <DataTable data={open} columns={cols} filters={[{ id: 'client', label: 'Client' }, { id: 'bucket', label: 'Aging' }]} onRowClick={(r) => navigate({ to: '/app/finance/invoices/$invoiceId', params: { invoiceId: r.id } })} emptyText="No outstanding receivables 🎉" />
      </div>
    </>
  )
}
