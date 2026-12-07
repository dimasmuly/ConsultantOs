import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { addDays, format, parseISO } from 'date-fns'
import { CheckCircle2, Plus, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { FormDialog } from '@/components/common/form-dialog'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { invoiceTotalSaas, useSaas } from '@/features/saas'
import { useInvalidate } from '@/lib/api'
import { TODAY, formatDate, formatIDR, formatIDRCompact, sum } from '@/lib/format'
import { db } from '@/lib/mock/db'
import type { SaasInvoice } from '@/lib/types'

export const Route = createFileRoute('/provider/billing')({ component: Billing })

function Billing() {
  const s = useSaas()
  const invalidate = useInvalidate()
  const [open, setOpen] = useState(false)
  const [paying, setPaying] = useState<SaasInvoice | null>(null)
  const rows = s.invoices.slice().sort((a, b) => b.issueDate.localeCompare(a.issueDate))
  const cols: Columns<SaasInvoice> = [
    { id: 'number', header: 'Invoice', accessorFn: (r) => r.number, cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> },
    { id: 'customer', header: 'Customer', accessorFn: (r) => s.customerName(r.customerId) },
    { id: 'type', header: 'Type', accessorFn: (r) => r.type },
    { id: 'desc', header: 'Description', accessorFn: (r) => r.description, cell: ({ row }) => <div className="max-w-64"><div className="truncate">{row.original.description}</div><div className="text-xs text-muted-foreground">{row.original.period}</div></div> },
    { id: 'issue', header: 'Issued', accessorFn: (r) => r.issueDate, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'due', header: 'Due', accessorFn: (r) => r.dueDate, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'total', header: 'Total (incl. VAT)', accessorFn: (r) => invoiceTotalSaas(r), ...right, cell: ({ row }) => <div><div>{formatIDR(invoiceTotalSaas(row.original))}</div>{row.original.discount > 0 && <div className="text-xs text-muted-foreground">disc. {formatIDRCompact(row.original.discount)}</div>}</div> },
    { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
    {
      id: '_a',
      header: '',
      cell: ({ row }) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {['Issued', 'Overdue'].includes(row.original.status) && <Button size="xs" variant="outline" onClick={() => setPaying(row.original)}><CheckCircle2 /> Confirm payment</Button>}
          {row.original.status === 'Paid' && (
            <Button size="xs" variant="ghost" onClick={() => { db.update('saasInvoices', row.original.id, { status: 'Refunded' }); const p = s.payments.find((x) => x.invoiceId === row.original.id); if (p) db.update('saasPayments', p.id, { status: 'Refunded' }); toast.success('Refund recorded'); invalidate() }}>
              <Undo2 /> Refund
            </Button>
          )}
        </div>
      ),
    },
  ]
  const outstanding = rows.filter((i) => ['Issued', 'Overdue'].includes(i.status))
  return (
    <>
      <PageHeader
        title="Billing Management"
        description="SaaS subscription invoices issued by ConsultingOS to customer companies (never mixed with customers' own project invoices). Includes renewals, discounts, refunds and additional services."
        actions={<Button onClick={() => setOpen(true)}><Plus /> Additional service invoice</Button>}
      />
      <StatGrid cols={4}>
        <StatCard label="Billed YTD (incl. VAT)" value={formatIDRCompact(sum(rows.filter((i) => i.issueDate >= '2026-01-01' && i.status !== 'Void'), invoiceTotalSaas))} />
        <StatCard label="Outstanding" value={formatIDRCompact(sum(outstanding, invoiceTotalSaas))} hint={`${outstanding.length} invoices`} />
        <StatCard label="Overdue" value={rows.filter((i) => i.status === 'Overdue').length} tone="danger" />
        <StatCard label="Additional services billed" value={formatIDRCompact(sum(rows.filter((i) => i.type === 'Additional Service'), (i) => i.amount))} />
      </StatGrid>
      <div className="mt-6">
        <DataTable data={rows} columns={cols} filters={[{ id: 'customer', label: 'Customer' }, { id: 'type', label: 'Type' }, { id: 'status', label: 'Status' }]} />
      </div>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Bill an additional service"
        fields={[
          { name: 'customerId', label: 'Customer', type: 'select', options: s.customers.map((c) => ({ value: c.id, label: c.companyName })), required: true },
          { name: 'description', label: 'Service', type: 'select', options: ['Implementation Services', 'KPI Framework Setup', 'Business Process Configuration', 'Data Migration', 'Training', 'Custom Reports', 'Customization', 'Premium Support', 'Enterprise Services'], required: true },
          { name: 'amount', label: 'Amount (excl. VAT)', type: 'money', required: true },
          { name: 'discount', label: 'Discount', type: 'money' },
        ]}
        initial={{ discount: 0 }}
        onSubmit={(v) => {
          const amount = Number(v.amount)
          const discount = Number(v.discount)
          db.insert('saasInvoices', { number: `COS-SRV-${TODAY.slice(2, 4)}${TODAY.slice(5, 7)}-${String(rows.length + 1).padStart(4, '0')}`, customerId: String(v.customerId), type: 'Additional Service', description: String(v.description), period: format(parseISO(TODAY), 'MMM yyyy'), issueDate: TODAY, dueDate: format(addDays(parseISO(TODAY), 30), 'yyyy-MM-dd'), amount, discount, tax: Math.round((amount - discount) * 0.11), status: 'Issued' })
          toast.success('Invoice issued')
          invalidate()
        }}
      />
      <FormDialog
        open={!!paying}
        onOpenChange={(o) => !o && setPaying(null)}
        title="Confirm payment"
        description={paying ? `${paying.number} · ${formatIDR(invoiceTotalSaas(paying))}` : ''}
        fields={[
          { name: 'date', label: 'Payment date', type: 'date', required: true },
          { name: 'method', label: 'Method', type: 'select', options: ['Bank Transfer', 'Virtual Account', 'Credit Card'], required: true },
          { name: 'reference', label: 'Reference', required: true },
        ]}
        initial={{ date: TODAY, method: 'Bank Transfer' }}
        onSubmit={(v) => {
          if (!paying) return
          db.insert('saasPayments', { invoiceId: paying.id, customerId: paying.customerId, date: String(v.date), amount: invoiceTotalSaas(paying), method: String(v.method), reference: String(v.reference), status: 'Confirmed' })
          db.update('saasInvoices', paying.id, { status: 'Paid' })
          const sub = s.subs.find((x) => x.id === paying.subscriptionId)
          if (sub) {
            const stillOverdue = s.invoices.some((i) => i.subscriptionId === sub.id && i.id !== paying.id && i.status === 'Overdue')
            db.update('subscriptions', sub.id, { paymentStatus: stillOverdue ? 'Overdue' : 'Paid', status: sub.status === 'Past Due' && !stillOverdue ? 'Active' : sub.status })
            if (sub.status === 'Past Due' && !stillOverdue) db.update('saasCustomers', sub.customerId, { status: 'Active' })
          }
          toast.success('Payment confirmed')
          invalidate()
        }}
      />
    </>
  )
}
