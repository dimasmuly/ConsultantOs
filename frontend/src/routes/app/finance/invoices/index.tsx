import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { addDays, format, parseISO } from 'date-fns'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { FormDialog } from '@/components/common/form-dialog'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useInvalidate, useList } from '@/lib/api'
import { invoiceDisplayStatus, invoiceOutstanding, invoicePaid, invoiceTotal } from '@/lib/calc'
import { TODAY, formatDate, formatIDR, formatIDRCompact, sum } from '@/lib/format'
import { db } from '@/lib/mock/db'
import { useNames, useSettings } from '@/lib/lookups'
import { hasRole, useWorkspace } from '@/lib/session'
import type { Invoice } from '@/lib/types'

export const Route = createFileRoute('/app/finance/invoices/')({ component: Invoices })

function Invoices() {
  const session = useWorkspace()
  const names = useNames()
  const settings = useSettings()
  const navigate = useNavigate()
  const invalidate = useInvalidate()
  const invoices = useList('invoices').data
  const payments = useList('payments').data
  const contracts = useList('contracts').data
  const projects = useList('projects').data
  const [open, setOpen] = useState(false)
  const canCreate = hasRole(session, 'Finance', 'Director')

  const unbilled = contracts.flatMap((c) =>
    c.billingSchedule.filter((b) => !invoices.some((i) => i.billingTermId === b.id)).map((b) => ({ c, b, label: `${c.number} · ${b.term} ${b.percentage}% — ${b.description} (${formatIDRCompact(b.amount)})` })),
  )
  const status = (i: Invoice) => invoiceDisplayStatus(i, payments)
  const cols: Columns<Invoice> = [
    { id: 'number', header: 'Invoice', accessorFn: (r) => r.number, cell: ({ row }) => <div><div className="font-mono text-xs font-medium">{row.original.number}</div><div className="max-w-64 truncate text-xs text-muted-foreground">{row.original.items[0]?.description}</div></div> },
    { id: 'client', header: 'Client', accessorFn: (r) => names.client(r.clientId) },
    { id: 'project', header: 'Project', accessorFn: (r) => names.projectCode(r.projectId) },
    { id: 'issue', header: 'Issued', accessorFn: (r) => r.issueDate, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'due', header: 'Due', accessorFn: (r) => r.dueDate, cell: ({ row }) => <span className={status(row.original) === 'Overdue' ? 'text-destructive' : ''}>{formatDate(row.original.dueDate)}</span> },
    { id: 'total', header: 'Total (incl. VAT)', accessorFn: (r) => invoiceTotal(r), ...right, cell: ({ getValue }) => formatIDR(getValue()) },
    { id: 'paid', header: 'Paid', accessorFn: (r) => invoicePaid(r, payments), ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'balance', header: 'Balance', accessorFn: (r) => invoiceOutstanding(r, payments), ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'status', header: 'Status', accessorFn: (r) => status(r), cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
  ]

  return (
    <>
      <PageHeader
        title="Invoice Management"
        description="Customer project invoices to your clients (separate from ConsultingOS subscription invoices). PM verifies milestone → Finance prepares & validates → Director approves → Finance records payment."
        actions={canCreate && <Button onClick={() => setOpen(true)}><Plus /> New invoice</Button>}
      />
      <StatGrid cols={5}>
        <StatCard label="Invoiced (incl. VAT)" value={formatIDRCompact(sum(invoices.filter((i) => !['Draft', 'Cancelled', 'Pending Approval'].includes(i.status)), invoiceTotal))} />
        <StatCard label="Collected" value={formatIDRCompact(sum(payments, (p) => p.amount))} />
        <StatCard label="Outstanding" value={formatIDRCompact(sum(invoices, (i) => invoiceOutstanding(i, payments)))} />
        <StatCard label="Overdue" value={invoices.filter((i) => status(i) === 'Overdue').length} tone="danger" />
        <StatCard label="Awaiting approval" value={invoices.filter((i) => i.status === 'Pending Approval').length} tone="warning" />
      </StatGrid>
      <div className="mt-6">
        <DataTable
          data={invoices.slice().sort((a, b) => b.issueDate.localeCompare(a.issueDate))}
          columns={cols}
          filters={[{ id: 'client', label: 'Client' }, { id: 'status', label: 'Status' }]}
          onRowClick={(r) => navigate({ to: '/app/finance/invoices/$invoiceId', params: { invoiceId: r.id } })}
        />
      </div>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="New invoice from billing schedule"
        description="Invoices are generated from contract terms (milestone or termin)."
        fields={[
          { name: 'term', label: 'Billing term', type: 'select', options: unbilled.map((u) => ({ value: u.b.id, label: u.label })), required: true, full: true },
          { name: 'issueDate', label: 'Invoice date', type: 'date', required: true },
          { name: 'terms', label: 'Payment terms (days)', type: 'number' },
          { name: 'taxRate', label: 'VAT (%)', type: 'percent' },
          { name: 'notes', label: 'Notes', type: 'textarea' },
        ]}
        initial={{ issueDate: TODAY, terms: 30, taxRate: settings?.defaultTaxRate ?? 11 }}
        onSubmit={(v) => {
          const u = unbilled.find((x) => x.b.id === v.term)!
          const project = projects.find((p) => p.contractId === u.c.id)
          const inv = db.insert('invoices', {
            number: `INV/ALC/${String(v.issueDate).slice(0, 4)}/${String(invoices.length + 41).padStart(4, '0')}`,
            clientId: u.c.clientId,
            contractId: u.c.id,
            projectId: project?.id ?? '',
            billingTermId: u.b.id,
            issueDate: String(v.issueDate),
            dueDate: format(addDays(parseISO(String(v.issueDate)), Number(v.terms) || 30), 'yyyy-MM-dd'),
            items: [{ description: `${u.b.term} — ${u.b.description} (${u.b.percentage}% of contract ${u.c.number})`, amount: u.b.amount }],
            taxRate: Number(v.taxRate),
            status: 'Draft',
            notes: String(v.notes ?? ''),
          })
          toast.success('Draft invoice created')
          invalidate()
          navigate({ to: '/app/finance/invoices/$invoiceId', params: { invoiceId: inv.id } })
        }}
      />
    </>
  )
}
