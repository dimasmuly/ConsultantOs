import { createFileRoute } from '@tanstack/react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { CHART_COLORS, ChartTooltip, axisProps, gridProps, moneyTick } from '@/components/common/charts'
import { useSaas } from '@/features/saas'
import { formatDate, formatIDR, formatIDRCompact, formatMonth, sum } from '@/lib/format'
import type { SaasPayment } from '@/lib/types'

export const Route = createFileRoute('/provider/payments')({ component: Payments })

function Payments() {
  const s = useSaas()
  const rows = s.payments.slice().sort((a, b) => b.date.localeCompare(a.date))
  const months = Array.from({ length: 11 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`)
  const chart = months.map((m) => ({ month: formatMonth(m).slice(0, 3), amount: sum(rows.filter((p) => p.date.startsWith(m) && p.status === 'Confirmed'), (p) => p.amount) }))
  const cols: Columns<SaasPayment> = [
    { id: 'date', header: 'Date', accessorFn: (r) => r.date, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'customer', header: 'Customer', accessorFn: (r) => s.customerName(r.customerId) },
    { id: 'invoice', header: 'Invoice', accessorFn: (r) => s.invoices.find((i) => i.id === r.invoiceId)?.number ?? '—', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> },
    { id: 'method', header: 'Method', accessorFn: (r) => r.method },
    { id: 'ref', header: 'Reference', accessorFn: (r) => r.reference, cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> },
    { id: 'amount', header: 'Amount', accessorFn: (r) => r.amount, ...right, cell: ({ getValue }) => formatIDR(getValue()) },
    { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
  ]
  return (
    <>
      <PageHeader title="Payment Management" description="Subscription payment records and confirmations from the payment gateway / bank transfer." />
      <StatGrid cols={3}>
        <StatCard label="Collected YTD" value={formatIDRCompact(sum(rows.filter((p) => p.status === 'Confirmed' && p.date >= '2026-01-01'), (p) => p.amount))} />
        <StatCard label="Payments" value={rows.length} />
        <StatCard label="Refunded" value={formatIDRCompact(sum(rows.filter((p) => p.status === 'Refunded'), (p) => p.amount))} />
      </StatGrid>
      <Section title="Collections by month" className="mt-4">
        <div className="h-52">
          <ResponsiveContainer>
            <BarChart data={chart}>
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="month" {...axisProps} />
              <YAxis {...axisProps} tickFormatter={moneyTick} width={52} />
              <Tooltip content={<ChartTooltip format={formatIDRCompact} />} />
              <Bar dataKey="amount" name="Collected" fill={CHART_COLORS[1]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>
      <div className="mt-4">
        <DataTable data={rows} columns={cols} filters={[{ id: 'customer', label: 'Customer' }, { id: 'method', label: 'Method' }, { id: 'status', label: 'Status' }]} />
      </div>
    </>
  )
}
