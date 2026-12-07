import { createFileRoute, Link } from '@tanstack/react-router'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CrudTable } from '@/components/common/crud'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { Meter, PageHeader } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { invoicePaid, invoiceSubtotal } from '@/lib/calc'
import { TODAY, formatIDR, formatIDRCompact, formatMonth, sum } from '@/lib/format'
import { useNames, useSettings } from '@/lib/lookups'
import type { Contract } from '@/lib/types'

export const Route = createFileRoute('/app/finance/revenue')({ component: Revenue })

function Revenue() {
  const names = useNames()
  const settings = useSettings()
  const contracts = useList('contracts').data
  const projects = useList('projects').data
  const invoices = useList('invoices').data
  const payments = useList('payments').data
  const revenue = useList('revenueRecognitions').data

  const rows = contracts.map((c) => {
    const pids = projects.filter((p) => p.contractId === c.id).map((p) => p.id)
    const invs = invoices.filter((i) => i.contractId === c.id && !['Draft', 'Pending Approval', 'Cancelled'].includes(i.status))
    return {
      c,
      planned: sum(c.billingSchedule.filter((b) => b.plannedDate <= TODAY), (b) => b.amount),
      recognized: sum(revenue.filter((r) => pids.includes(r.projectId)), (r) => r.amount),
      invoiced: sum(invs, invoiceSubtotal),
      collected: sum(invs, (i) => invoicePaid(i, payments) / (1 + i.taxRate / 100)),
    }
  })
  type R = (typeof rows)[number]
  const cols: Columns<R> = [
    { id: 'c', header: 'Contract', accessorFn: (r) => r.c.number, cell: ({ row }) => <Link to="/app/projects/contracts/$contractId" params={{ contractId: row.original.c.id }} onClick={(e) => e.stopPropagation()} className="hover:underline"><div className="font-medium">{row.original.c.title}</div><div className="font-mono text-xs text-muted-foreground">{row.original.c.number}</div></Link> },
    { id: 'client', header: 'Client', accessorFn: (r) => names.client(r.c.clientId) },
    { id: 'value', header: 'Contract value', accessorFn: (r) => r.c.value, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'planned', header: 'Planned (to date)', accessorFn: (r) => r.planned, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'recognized', header: 'Recognized', accessorFn: (r) => r.recognized, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'invoiced', header: 'Invoiced', accessorFn: (r) => r.invoiced, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'collected', header: 'Collected', accessorFn: (r) => r.collected, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    { id: 'coverage', header: 'Collected / value', accessorFn: (r) => r.collected / r.c.value, cell: ({ row }) => <div className="w-28"><Meter value={row.original.collected} max={row.original.c.value} tone="primary" /></div> },
    { id: 'status', header: 'Status', accessorFn: (r) => (r.c as Contract).status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
  ]

  return (
    <>
      <PageHeader
        title="Contract & Revenue Management"
        description={`ConsultingOS distinguishes Contract Value, Planned Revenue, Recognized Revenue, Invoiced Amount and Collected Amount. Recognition basis: ${settings?.revenueRecognition ?? '—'} (configurable in Business Policies).`}
      />
      <Tabs defaultValue="contracts">
        <TabsList>
          <TabsTrigger value="contracts">By contract</TabsTrigger>
          <TabsTrigger value="recognition">Revenue recognition entries</TabsTrigger>
        </TabsList>
        <TabsContent value="contracts" className="mt-4">
          <DataTable data={rows} columns={cols} hideSearch />
        </TabsContent>
        <TabsContent value="recognition" className="mt-4">
          <CrudTable
            collection="revenueRecognitions"
            entityName="Recognition entry"
            filters={[{ id: 'project', label: 'Project' }, { id: 'period', label: 'Period' }]}
            defaults={{ period: TODAY.slice(0, 7), basis: settings?.revenueRecognition ?? 'Percentage of Completion' }}
            beforeSave={(v) => ({ ...v, amount: Number(v.amount) }) as never}
            columns={[
              { id: 'period', header: 'Period', accessorFn: (r) => formatMonth(r.period) },
              { id: 'project', header: 'Project', accessorFn: (r) => names.projectCode(r.projectId) },
              { id: 'basis', header: 'Basis', accessorFn: (r) => r.basis },
              { id: 'amount', header: 'Amount', accessorFn: (r) => r.amount, ...right, cell: ({ getValue }) => formatIDR(getValue()) },
              { id: 'note', header: 'Note', accessorFn: (r) => r.note },
            ]}
            fields={[
              { name: 'projectId', label: 'Project', type: 'select', options: names.options.projects, required: true },
              { name: 'period', label: 'Period (yyyy-MM)', required: true },
              { name: 'basis', label: 'Basis', type: 'select', options: ['Milestone', 'Percentage of Completion'] },
              { name: 'amount', label: 'Recognized amount', type: 'money', required: true },
              { name: 'note', label: 'Note', full: true },
            ]}
          />
        </TabsContent>
      </Tabs>
    </>
  )
}
