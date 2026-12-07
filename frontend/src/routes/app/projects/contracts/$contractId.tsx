import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { FileText, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { FormDialog } from '@/components/common/form-dialog'
import { DetailList, EmptyState, PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useInvalidate, useList, useMutations, useRecord } from '@/lib/api'
import { invoiceDisplayStatus, invoicePaid, invoiceSubtotal } from '@/lib/calc'
import { TODAY, formatDate, formatIDR, formatPct, sum, uid } from '@/lib/format'
import { db } from '@/lib/mock/db'
import { useNames, useSettings } from '@/lib/lookups'
import { hasRole, useWorkspace } from '@/lib/session'
import { addDays, format, parseISO } from 'date-fns'

export const Route = createFileRoute('/app/projects/contracts/$contractId')({ component: ContractDetail })

function ContractDetail() {
  const { contractId } = Route.useParams()
  const session = useWorkspace()
  const names = useNames()
  const settings = useSettings()
  const invalidate = useInvalidate()
  const { data: c } = useRecord('contracts', contractId)
  const projects = useList('projects').data.filter((p) => p.contractId === contractId)
  const invoices = useList('invoices').data.filter((i) => i.contractId === contractId)
  const payments = useList('payments').data
  const milestones = useList('milestones').data
  const revenue = useList('revenueRecognitions').data
  const m = useMutations('contracts')
  const [adding, setAdding] = useState(false)
  const canEdit = hasRole(session, 'Director', 'Finance')
  if (!c) return <EmptyState title="Contract not found" />

  const invoiced = sum(invoices.filter((i) => !['Draft', 'Cancelled'].includes(i.status)), invoiceSubtotal)
  const collected = sum(invoices, (i) => invoicePaid(i, payments) / (1 + i.taxRate / 100))
  const recognized = sum(revenue.filter((r) => projects.some((p) => p.id === r.projectId)), (r) => r.amount)
  const planned = sum(c.billingSchedule.filter((b) => b.plannedDate <= TODAY), (b) => b.amount)
  const scheduled = sum(c.billingSchedule, (b) => b.percentage)

  const createInvoice = (termId: string) => {
    const term = c.billingSchedule.find((b) => b.id === termId)!
    const project = projects[0]
    const seq = db.list('invoices').length + 41
    const inv = db.insert('invoices', {
      number: `INV/ALC/${TODAY.slice(0, 4)}/${String(seq).padStart(4, '0')}`,
      clientId: c.clientId,
      contractId: c.id,
      projectId: project?.id ?? '',
      billingTermId: term.id,
      issueDate: TODAY,
      dueDate: format(addDays(parseISO(TODAY), 30), 'yyyy-MM-dd'),
      items: [{ description: `${term.term} — ${term.description} (${term.percentage}% of contract ${c.number})`, amount: term.amount }],
      taxRate: settings?.defaultTaxRate ?? 11,
      status: 'Draft',
      notes: '',
    })
    toast.success('Draft invoice created', { description: inv.number })
    invalidate()
  }

  return (
    <>
      <PageHeader back={{ to: '/app/projects/contracts', label: 'Contracts' }} title={c.title} description={`${c.number} · ${names.client(c.clientId)}`} meta={<StatusBadge status={c.status} />} />
      <p className="-mt-3 mb-4 text-xs text-muted-foreground">Financial flow: Client Contract → Revenue Plan → Project Budget → Actual Cost → Invoice → Payment → Project Profitability</p>
      <StatGrid cols={5}>
        <StatCard label="Contract value" value={formatIDR(c.value)} />
        <StatCard label="Planned revenue to date" value={formatIDR(planned)} hint="Billing schedule up to today" />
        <StatCard label="Recognized revenue" value={formatIDR(recognized)} />
        <StatCard label="Invoiced amount" value={formatIDR(invoiced)} progress={(invoiced / c.value) * 100} />
        <StatCard label="Collected amount" value={formatIDR(collected)} progress={(collected / c.value) * 100} />
      </StatGrid>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="Contract details">
          <DetailList
            cols={1}
            items={[
              ['Client', names.client(c.clientId)],
              ['Currency', c.currency],
              ['Signed', formatDate(c.signDate)],
              ['Work period', `${formatDate(c.startDate)} – ${formatDate(c.endDate)}`],
              ['Payment terms', c.paymentTerms],
              ['Scope', c.scope],
              [
                'Projects',
                projects.map((p) => (
                  <Link key={p.id} to="/app/projects/$projectId" params={{ projectId: p.id }} className="block text-primary hover:underline">
                    {p.code} — {p.name}
                  </Link>
                )),
              ],
              ['Documents', <span className="inline-flex items-center gap-1 text-primary"><FileText className="size-3.5" /> {c.number.replaceAll('/', '-')}.pdf</span>],
            ]}
          />
        </Section>
        <Section
          title="Billing schedule (revenue plan)"
          description={`Termin / milestone based · ${scheduled}% of contract scheduled`}
          className="lg:col-span-2"
          actions={canEdit && <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus /> Add term</Button>}
        >
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>Term</TableHead>
                  <TableHead>Trigger</TableHead>
                  <TableHead className="text-right">%</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Planned</TableHead>
                  <TableHead>Invoice</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {c.billingSchedule.map((b) => {
                  const inv = invoices.find((i) => i.billingTermId === b.id)
                  const ms = milestones.find((x) => x.id === b.milestoneId)
                  return (
                    <TableRow key={b.id}>
                      <TableCell className="font-medium">{b.term}</TableCell>
                      <TableCell>
                        <div>{b.description}</div>
                        {ms && <div className="text-xs text-muted-foreground">Milestone: {ms.name} · <StatusBadge status={ms.status} /></div>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatPct(b.percentage, 0)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatIDR(b.amount)}</TableCell>
                      <TableCell className="text-xs">{formatDate(b.plannedDate)}</TableCell>
                      <TableCell>
                        {inv ? (
                          <Link to="/app/finance/invoices/$invoiceId" params={{ invoiceId: inv.id }} className="inline-flex items-center gap-2 hover:underline">
                            <span className="font-mono text-xs">{inv.number}</span>
                            <StatusBadge status={invoiceDisplayStatus(inv, payments)} />
                          </Link>
                        ) : hasRole(session, 'Finance', 'Director') ? (
                          <Button size="xs" variant="outline" onClick={() => createInvoice(b.id)}>
                            Create invoice
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not invoiced</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {canEdit && !inv && (
                          <Button size="icon-xs" variant="ghost" aria-label="Remove term" onClick={() => m.update(c.id, { billingSchedule: c.billingSchedule.filter((x) => x.id !== b.id) }, 'Term removed')}>
                            <Trash2 />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </Section>
      </div>
      <FormDialog
        open={adding}
        onOpenChange={setAdding}
        title="Add billing term"
        fields={[
          { name: 'term', label: 'Term label', required: true, placeholder: 'e.g. T5' },
          { name: 'percentage', label: 'Percentage of contract', type: 'percent', min: 1, max: 100 },
          { name: 'description', label: 'Trigger / description', required: true, full: true },
          { name: 'milestoneId', label: 'Linked milestone', type: 'select', options: milestones.filter((x) => projects.some((p) => p.id === x.projectId)).map((x) => ({ value: x.id, label: x.name })) },
          { name: 'plannedDate', label: 'Planned billing date', type: 'date', required: true },
        ]}
        initial={{ term: `T${c.billingSchedule.length + 1}`, percentage: Math.max(0, 100 - scheduled), plannedDate: TODAY }}
        onSubmit={(v) =>
          m.update(c.id, { billingSchedule: [...c.billingSchedule, { id: uid('bt'), term: String(v.term), description: String(v.description), milestoneId: (v.milestoneId as string) || undefined, percentage: Number(v.percentage), amount: (c.value * Number(v.percentage)) / 100, plannedDate: String(v.plannedDate) }] }, 'Billing term added')
        }
      />
    </>
  )
}
