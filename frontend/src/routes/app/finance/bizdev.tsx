import { createFileRoute } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CrudTable } from '@/components/common/crud'
import { right } from '@/components/common/data-table'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useInvalidate, useList, useMutations } from '@/lib/api'
import { TODAY, formatDate, formatIDR, formatIDRCompact, sum } from '@/lib/format'
import { db } from '@/lib/mock/db'
import { useNames } from '@/lib/lookups'
import type { BdLead } from '@/lib/types'

export const Route = createFileRoute('/app/finance/bizdev')({ component: BizDev })

const STAGES: BdLead['stage'][] = ['Lead', 'Prospect', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']

function BizDev() {
  const names = useNames()
  const invalidate = useInvalidate()
  const leads = useList('bdLeads').data
  const clients = useList('clients').data
  const m = useMutations('bdLeads')
  const open = leads.filter((l) => !['Won', 'Lost'].includes(l.stage))
  const closed = leads.filter((l) => ['Won', 'Lost'].includes(l.stage))

  const convert = (l: BdLead) => {
    let client = clients.find((c) => c.name === l.company)
    if (!client) client = db.insert('clients', { name: l.company, industry: l.industry, address: '', contactName: l.contact, contactEmail: '', phone: '', status: 'Active' })
    const c = db.insert('contracts', { number: `CTR/ALC/${TODAY.slice(0, 4)}/${String(30 + leads.length).padStart(3, '0')}`, title: l.service, clientId: client.id, value: l.estimatedValue, currency: 'IDR', signDate: TODAY, startDate: TODAY, endDate: TODAY, scope: l.service, paymentTerms: 'To be defined', status: 'Draft', billingSchedule: [] })
    db.update('bdLeads', l.id, { stage: 'Won', probability: 100 })
    toast.success('Converted to contract', { description: `${c.number} created as Draft` })
    invalidate()
  }

  return (
    <>
      <PageHeader title="Business Development" description="Lead → prospect → opportunity → proposal → contract conversion, with weighted forecast and client retention." />
      <StatGrid cols={4}>
        <StatCard label="Open pipeline" value={formatIDRCompact(sum(open, (l) => l.estimatedValue))} hint={`${open.length} opportunities`} />
        <StatCard label="Weighted forecast" value={formatIDRCompact(sum(open, (l) => (l.estimatedValue * l.probability) / 100))} />
        <StatCard label="Win rate" value={`${closed.length ? Math.round((closed.filter((l) => l.stage === 'Won').length / closed.length) * 100) : 0}%`} hint={`${closed.length} closed`} />
        <StatCard label="Repeat-client opportunities" value={leads.filter((l) => l.source === 'Existing Client').length} hint="Client retention" />
      </StatGrid>
      <Tabs defaultValue="pipeline" className="mt-6">
        <TabsList>
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="leads">Leads & opportunities</TabsTrigger>
          <TabsTrigger value="proposals">Proposals</TabsTrigger>
        </TabsList>
        <TabsContent value="pipeline" className="mt-4">
          <div className="flex gap-3 overflow-x-auto pb-3">
            {STAGES.map((s) => {
              const items = leads.filter((l) => l.stage === s)
              return (
                <div key={s} className="flex w-60 shrink-0 flex-col gap-2">
                  <div className="flex items-center justify-between px-1 text-xs">
                    <StatusBadge status={s} />
                    <span className="text-muted-foreground">{formatIDRCompact(sum(items, (l) => l.estimatedValue))}</span>
                  </div>
                  <div className="flex min-h-24 flex-col gap-2 rounded-lg bg-muted/40 p-2">
                    {items.map((l) => (
                      <Card key={l.id} size="sm">
                        <CardContent className="flex flex-col gap-1.5 text-xs">
                          <div className="text-sm font-medium">{l.company}</div>
                          <div className="text-muted-foreground">{l.service}</div>
                          <div className="flex justify-between"><span className="font-medium">{formatIDRCompact(l.estimatedValue)}</span><span>{l.probability}%</span></div>
                          <div className="text-muted-foreground">Next: {l.nextAction}</div>
                          <div className="flex gap-1">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild><Button size="xs" variant="outline">Move <ArrowRight /></Button></DropdownMenuTrigger>
                              <DropdownMenuContent>{STAGES.filter((x) => x !== s).map((x) => <DropdownMenuItem key={x} onClick={() => m.update(l.id, { stage: x }, `Moved to ${x}`)}>{x}</DropdownMenuItem>)}</DropdownMenuContent>
                            </DropdownMenu>
                            {(s === 'Negotiation' || s === 'Won') && <Button size="xs" onClick={() => convert(l)}>To contract</Button>}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </TabsContent>
        <TabsContent value="leads" className="mt-4">
          <CrudTable
            collection="bdLeads"
            entityName="Opportunity"
            filters={[{ id: 'stage', label: 'Stage' }, { id: 'source', label: 'Source' }]}
            defaults={{ stage: 'Lead', probability: 10, ownerId: 'e6', expectedClose: TODAY }}
            beforeSave={(v) => ({ ...v, estimatedValue: Number(v.estimatedValue), probability: Number(v.probability) }) as never}
            columns={[
              { id: 'company', header: 'Company', accessorFn: (r) => r.company, cell: ({ row }) => <div><div className="font-medium">{row.original.company}</div><div className="text-xs text-muted-foreground">{row.original.contact} · {row.original.industry}</div></div> },
              { id: 'service', header: 'Service', accessorFn: (r) => r.service },
              { id: 'source', header: 'Source', accessorFn: (r) => r.source },
              { id: 'value', header: 'Est. value', accessorFn: (r) => r.estimatedValue, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
              { id: 'prob', header: 'Probability', accessorFn: (r) => r.probability, ...right, cell: ({ getValue }) => `${getValue()}%` },
              { id: 'close', header: 'Expected close', accessorFn: (r) => r.expectedClose, cell: ({ getValue }) => formatDate(getValue()) },
              { id: 'owner', header: 'Owner', accessorFn: (r) => names.employee(r.ownerId) },
              { id: 'stage', header: 'Stage', accessorFn: (r) => r.stage, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
            ]}
            fields={[
              { name: 'company', label: 'Company', required: true },
              { name: 'contact', label: 'Contact person', required: true },
              { name: 'industry', label: 'Industry' },
              { name: 'service', label: 'Service / need', required: true },
              { name: 'source', label: 'Source', type: 'select', options: ['Referral', 'Existing Client', 'Industry Event', 'Website', 'Tender', 'Partnership'] },
              { name: 'estimatedValue', label: 'Estimated value', type: 'money' },
              { name: 'probability', label: 'Probability (%)', type: 'percent', min: 0, max: 100 },
              { name: 'stage', label: 'Stage', type: 'select', options: STAGES },
              { name: 'ownerId', label: 'Owner', type: 'select', options: names.options.employees },
              { name: 'expectedClose', label: 'Expected close', type: 'date' },
              { name: 'nextAction', label: 'Next action', full: true },
            ]}
          />
        </TabsContent>
        <TabsContent value="proposals" className="mt-4">
          <CrudTable
            collection="proposals"
            entityName="Proposal"
            filters={[{ id: 'status', label: 'Status' }]}
            defaults={{ status: 'Draft', version: 1, submittedAt: TODAY }}
            beforeSave={(v) => ({ ...v, value: Number(v.value), version: Number(v.version) }) as never}
            columns={[
              { id: 'number', header: 'Proposal', accessorFn: (r) => r.number, cell: ({ row }) => <div><div className="font-medium">{row.original.title}</div><div className="font-mono text-xs text-muted-foreground">{row.original.number} · v{row.original.version}</div></div> },
              { id: 'lead', header: 'Opportunity', accessorFn: (r) => leads.find((l) => l.id === r.leadId)?.company ?? '—' },
              { id: 'value', header: 'Value', accessorFn: (r) => r.value, ...right, cell: ({ getValue }) => formatIDR(getValue()) },
              { id: 'submitted', header: 'Submitted', accessorFn: (r) => r.submittedAt, cell: ({ getValue }) => formatDate(getValue()) },
              { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
            ]}
            fields={[
              { name: 'title', label: 'Title', required: true, full: true },
              { name: 'number', label: 'Proposal number', required: true },
              { name: 'leadId', label: 'Opportunity', type: 'select', options: leads.map((l) => ({ value: l.id, label: l.company })), required: true },
              { name: 'value', label: 'Value', type: 'money' },
              { name: 'version', label: 'Version', type: 'number' },
              { name: 'submittedAt', label: 'Submitted', type: 'date' },
              { name: 'status', label: 'Status', type: 'select', options: ['Draft', 'Submitted', 'Revised', 'Accepted', 'Rejected'] },
            ]}
          />
        </TabsContent>
      </Tabs>
    </>
  )
}
