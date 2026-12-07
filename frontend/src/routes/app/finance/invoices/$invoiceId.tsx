import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Ban, HandCoins, Printer, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { EntityApproval } from '@/components/common/approval-panel'
import { FormDialog } from '@/components/common/form-dialog'
import { EmptyState, PageHeader, Section } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useInvalidate, useList, useMutations, useRecord } from '@/lib/api'
import { invoiceDisplayStatus, invoiceOutstanding, invoicePaid, invoiceSubtotal, invoiceTax, invoiceTotal } from '@/lib/calc'
import { TODAY, formatDate, formatIDR } from '@/lib/format'
import { db } from '@/lib/mock/db'
import { useNames, useSettings } from '@/lib/lookups'
import { hasRole, useWorkspace } from '@/lib/session'
import { STEPS, submitApproval } from '@/lib/workflows'

export const Route = createFileRoute('/app/finance/invoices/$invoiceId')({ component: InvoiceDetail })

function InvoiceDetail() {
  const { invoiceId } = Route.useParams()
  const session = useWorkspace()
  const names = useNames()
  const settings = useSettings()
  const invalidate = useInvalidate()
  const { data: inv } = useRecord('invoices', invoiceId)
  const payments = useList('payments').data
  const clients = useList('clients').data
  const contracts = useList('contracts').data
  const m = useMutations('invoices')
  const payM = useMutations('payments')
  const [paying, setPaying] = useState(false)
  if (!inv) return <EmptyState title="Invoice not found" />
  const client = clients.find((c) => c.id === inv.clientId)
  const contract = contracts.find((c) => c.id === inv.contractId)
  const term = contract?.billingSchedule.find((b) => b.id === inv.billingTermId)
  const status = invoiceDisplayStatus(inv, payments)
  const paid = invoicePaid(inv, payments)
  const outstanding = invoiceOutstanding(inv, payments)
  const isFinance = hasRole(session, 'Finance')
  const myPayments = payments.filter((p) => p.invoiceId === inv.id)

  const submit = () => {
    db.update('invoices', inv.id, { status: 'Pending Approval' })
    submitApproval({ entityType: 'invoice', entityId: inv.id, projectId: inv.projectId, title: `Invoice ${term?.term ?? ''} — ${names.project(inv.projectId)}`, amount: invoiceTotal(inv), requestedById: session.employeeId, steps: STEPS.invoice() })
    toast.success('Submitted for approval', { description: 'PM verifies milestone → Finance validates → Director approves' })
    invalidate()
  }

  return (
    <>
      <PageHeader
        back={{ to: '/app/finance/invoices', label: 'Invoices' }}
        title={inv.number}
        description={`${names.client(inv.clientId)} · ${names.project(inv.projectId)}`}
        meta={<StatusBadge status={status} />}
        actions={
          <>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> Print
            </Button>
            {isFinance && inv.status === 'Draft' && (
              <Button onClick={submit}>
                <Send /> Submit for approval
              </Button>
            )}
            {isFinance && inv.status === 'Approved' && (
              <Button onClick={() => m.update(inv.id, { status: 'Sent' }, 'Invoice sent to client')}>
                <Send /> Mark as sent
              </Button>
            )}
            {isFinance && outstanding > 0 && ['Sent', 'Partially Paid', 'Overdue', 'Approved'].includes(inv.status) && (
              <Button onClick={() => setPaying(true)}>
                <HandCoins /> Record payment
              </Button>
            )}
            {isFinance && ['Draft', 'Approved', 'Sent'].includes(inv.status) && paid === 0 && (
              <Button variant="outline" onClick={() => m.update(inv.id, { status: 'Cancelled' }, 'Invoice voided')}>
                <Ban /> Void
              </Button>
            )}
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Section className="lg:col-span-2">
          <div className="flex flex-col gap-6 p-2 sm:p-4">
            <div className="flex flex-wrap justify-between gap-4">
              <div>
                <div className="text-lg font-semibold">{settings?.companyName ?? 'Company'}</div>
                <div className="text-xs text-muted-foreground">{settings?.address}</div>
                <div className="text-xs text-muted-foreground">NPWP {settings?.npwp}</div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-semibold tracking-tight">INVOICE</div>
                <div className="font-mono text-sm">{inv.number}</div>
              </div>
            </div>
            <div className="grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <div className="text-xs text-muted-foreground">Bill to</div>
                <div className="font-medium">{client?.name}</div>
                <div className="text-xs text-muted-foreground">{client?.address}</div>
                <div className="text-xs text-muted-foreground">Attn. {client?.contactName}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Contract / term</div>
                <div className="font-medium">{contract?.number}</div>
                <div className="text-xs text-muted-foreground">{term ? `${term.term} · ${term.percentage}%` : '—'}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Invoice date · Due date</div>
                <div className="font-medium">{formatDate(inv.issueDate)}</div>
                <div className={`text-xs ${status === 'Overdue' ? 'text-destructive' : 'text-muted-foreground'}`}>Due {formatDate(inv.dueDate)}</div>
              </div>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 font-medium">Description</th>
                  <th className="py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {inv.items.map((it, i) => (
                  <tr key={i} className="border-b">
                    <td className="py-3">{it.description}</td>
                    <td className="py-3 text-right tabular-nums">{formatIDR(it.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="ml-auto w-full max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="tabular-nums">{formatIDR(invoiceSubtotal(inv))}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">VAT {inv.taxRate}%</span><span className="tabular-nums">{formatIDR(invoiceTax(inv))}</span></div>
              <Separator />
              <div className="flex justify-between font-semibold"><span>Total</span><span className="tabular-nums">{formatIDR(invoiceTotal(inv))}</span></div>
              <div className="flex justify-between text-success"><span>Paid</span><span className="tabular-nums">{formatIDR(paid)}</span></div>
              <div className="flex justify-between font-semibold"><span>Balance due</span><span className="tabular-nums">{formatIDR(outstanding)}</span></div>
            </div>
            {inv.notes && <p className="text-xs text-muted-foreground">{inv.notes}</p>}
          </div>
        </Section>
        <div className="flex flex-col gap-4">
          <Section title="Approval">
            <EntityApproval entityType="invoice" entityId={inv.id} />
          </Section>
          <Section title="Payments" description="Partial payments supported">
            {myPayments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No payments recorded.</p>
            ) : (
              <ul className="divide-y text-sm">
                {myPayments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2 py-2">
                    <span>
                      <span className="block">{formatDate(p.date)}</span>
                      <span className="text-xs text-muted-foreground">{p.method} · {p.reference}</span>
                    </span>
                    <span className="font-medium tabular-nums">{formatIDR(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </div>
      <FormDialog
        open={paying}
        onOpenChange={setPaying}
        title="Record payment"
        description={`Balance due ${formatIDR(outstanding)}`}
        fields={[
          { name: 'date', label: 'Payment date', type: 'date', required: true },
          { name: 'amount', label: 'Amount received', type: 'money', required: true, min: 1, max: Math.ceil(outstanding) },
          { name: 'method', label: 'Method', type: 'select', options: ['Bank Transfer', 'Virtual Account', 'Giro', 'Cash'], required: true },
          { name: 'reference', label: 'Transaction reference', required: true },
        ]}
        initial={{ date: TODAY, amount: Math.round(outstanding), method: 'Bank Transfer' }}
        onSubmit={async (v) => {
          await payM.create({ ...v, amount: Number(v.amount), invoiceId: inv.id, clientId: inv.clientId } as never, 'Payment recorded')
          const remaining = outstanding - Number(v.amount)
          db.update('invoices', inv.id, { status: remaining <= 0.5 ? 'Paid' : 'Partially Paid' })
          invalidate()
        }}
      />
    </>
  )
}
