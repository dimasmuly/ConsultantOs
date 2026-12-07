import { createFileRoute, Link } from '@tanstack/react-router'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { useList } from '@/lib/api'
import { TODAY, formatDate, formatIDR, formatIDRCompact, sum } from '@/lib/format'
import { useNames } from '@/lib/lookups'
import type { Payment } from '@/lib/types'

export const Route = createFileRoute('/app/finance/payments')({ component: Payments })

function Payments() {
  const names = useNames()
  const payments = useList('payments').data.slice().sort((a, b) => b.date.localeCompare(a.date))
  const invoices = useList('invoices').data
  const cols: Columns<Payment> = [
    { id: 'date', header: 'Payment date', accessorFn: (r) => r.date, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'client', header: 'Client', accessorFn: (r) => names.client(r.clientId) },
    { id: 'invoice', header: 'Invoice', accessorFn: (r) => invoices.find((i) => i.id === r.invoiceId)?.number ?? '—', cell: ({ row, getValue }) => <Link to="/app/finance/invoices/$invoiceId" params={{ invoiceId: row.original.invoiceId }} className="font-mono text-xs text-primary hover:underline">{getValue()}</Link> },
    { id: 'method', header: 'Method', accessorFn: (r) => r.method },
    { id: 'ref', header: 'Reference', accessorFn: (r) => r.reference, cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> },
    { id: 'amount', header: 'Amount', accessorFn: (r) => r.amount, ...right, cell: ({ getValue }) => formatIDR(getValue()) },
  ]
  return (
    <>
      <PageHeader title="Payment Management" description="Payments received from clients — date, amount, method, reference and related invoice. Record new payments from the invoice page (partial payments supported)." />
      <StatGrid cols={3}>
        <StatCard label="Collected YTD" value={formatIDRCompact(sum(payments.filter((p) => p.date >= '2026-01-01'), (p) => p.amount))} />
        <StatCard label="Collected this month" value={formatIDRCompact(sum(payments.filter((p) => p.date.startsWith(TODAY.slice(0, 7))), (p) => p.amount))} />
        <StatCard label="Payments recorded" value={payments.length} />
      </StatGrid>
      <div className="mt-6">
        <DataTable data={payments} columns={cols} filters={[{ id: 'client', label: 'Client' }, { id: 'method', label: 'Method' }]} />
      </div>
    </>
  )
}
