import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ArrowRight, LayoutGrid, List } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { CrudTable } from '@/components/common/crud'
import { right } from '@/components/common/data-table'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useSaas } from '@/features/saas'
import { useInvalidate, useList, useMutations } from '@/lib/api'
import { TODAY, formatDate, formatIDRCompact, sum } from '@/lib/format'
import { db } from '@/lib/mock/db'
import type { SaasOpportunity, SalesStage } from '@/lib/types'

export const Route = createFileRoute('/provider/sales')({ component: Sales })

const STAGES: SalesStage[] = ['Lead Generation', 'Lead Qualification', 'Discovery Meeting', 'Product Demonstration', 'Business Needs Assessment', 'Proposal Submission', 'Commercial Negotiation', 'Contract Approval', 'Subscription Activation', 'Customer Onboarding', 'Lost']
const PROB: Record<SalesStage, number> = { 'Lead Generation': 5, 'Lead Qualification': 10, 'Discovery Meeting': 20, 'Product Demonstration': 30, 'Business Needs Assessment': 40, 'Proposal Submission': 50, 'Commercial Negotiation': 65, 'Contract Approval': 85, 'Subscription Activation': 100, 'Customer Onboarding': 100, Lost: 0 }

function Sales() {
  const s = useSaas()
  const invalidate = useInvalidate()
  const opps = useList('saasOpportunities').data
  const m = useMutations('saasOpportunities')
  const [view, setView] = useState<'board' | 'table'>('board')
  const open = opps.filter((o) => PROB[o.stage] > 0 && PROB[o.stage] < 100)
  const won = opps.filter((o) => PROB[o.stage] === 100)

  const move = (o: SaasOpportunity, stage: SalesStage) => {
    m.update(o.id, { stage }, `Moved to ${stage}`)
    if (stage === 'Contract Approval' && !s.customers.some((c) => c.companyName === o.company)) {
      db.insert('saasCustomers', { companyName: o.company, legalName: o.company, industry: o.industry, companySize: o.companySize, address: '', primaryContact: o.contactPerson, email: '', phone: '', acquisitionSource: o.source, accountManager: o.salesOwner, status: 'Registered', registeredAt: TODAY, verified: false })
      toast.message('Customer record created', { description: 'Verify and activate the subscription from Customers.' })
      invalidate()
    }
  }

  return (
    <>
      <PageHeader
        title="B2B Sales & CRM"
        description="Pipeline for selling ConsultingOS: lead → qualification → discovery → demo → needs assessment → proposal → negotiation → contract approval → subscription activation → onboarding."
        actions={
          <div className="flex rounded-lg border p-0.5">
            <Button size="sm" variant={view === 'board' ? 'secondary' : 'ghost'} onClick={() => setView('board')} aria-label="Board"><LayoutGrid /></Button>
            <Button size="sm" variant={view === 'table' ? 'secondary' : 'ghost'} onClick={() => setView('table')} aria-label="Table"><List /></Button>
          </div>
        }
      />
      <StatGrid cols={4}>
        <StatCard label="Open pipeline (ACV)" value={formatIDRCompact(sum(open, (o) => o.estimatedValue))} hint={`${open.length} opportunities`} />
        <StatCard label="Weighted forecast" value={formatIDRCompact(sum(open, (o) => (o.estimatedValue * PROB[o.stage]) / 100))} />
        <StatCard label="Won (ACV)" value={formatIDRCompact(sum(won, (o) => o.estimatedValue))} tone="success" />
        <StatCard label="Win rate" value={`${Math.round((won.length / Math.max(1, won.length + opps.filter((o) => o.stage === 'Lost').length)) * 100)}%`} />
      </StatGrid>
      <div className="mt-6">
        {view === 'board' ? (
          <div className="flex gap-3 overflow-x-auto pb-3">
            {STAGES.map((st) => {
              const items = opps.filter((o) => o.stage === st)
              return (
                <div key={st} className="flex w-60 shrink-0 flex-col gap-2">
                  <div className="flex items-center justify-between px-1 text-xs">
                    <span className="font-medium">{st}</span>
                    <span className="text-muted-foreground">{items.length}</span>
                  </div>
                  <div className="flex min-h-24 flex-col gap-2 rounded-lg bg-muted/40 p-2">
                    {items.map((o) => (
                      <Card key={o.id} size="sm">
                        <CardContent className="flex flex-col gap-1.5 text-xs">
                          <div className="text-sm font-medium">{o.company}</div>
                          <div className="text-muted-foreground">{o.contactPerson} · {o.companySize}</div>
                          <div className="flex justify-between"><StatusBadge status={s.planName(o.planId)} tone="primary" /><span className="font-medium">{formatIDRCompact(o.estimatedValue)}</span></div>
                          <div className="text-muted-foreground">Next: {o.nextAction}</div>
                          <div className="flex justify-between text-muted-foreground"><span>{o.salesOwner}</span><span>{formatDate(o.expectedClose, 'd MMM')}</span></div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button size="xs" variant="outline">Move <ArrowRight /></Button></DropdownMenuTrigger>
                            <DropdownMenuContent className="max-h-72 overflow-y-auto">{STAGES.filter((x) => x !== st).map((x) => <DropdownMenuItem key={x} onClick={() => move(o, x)}>{x}</DropdownMenuItem>)}</DropdownMenuContent>
                          </DropdownMenu>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        ) : null}
        <div className={view === 'board' ? 'hidden' : ''}>
          <CrudTable
            collection="saasOpportunities"
            entityName="Opportunity"
            filters={[{ id: 'stage', label: 'Stage' }, { id: 'owner', label: 'Owner' }]}
            defaults={{ stage: 'Lead Generation', planId: 'pl-pro', salesOwner: 'Rafi Hakim', expectedClose: TODAY, companySize: '11–30', notes: '' }}
            beforeSave={(v) => ({ ...v, estimatedValue: Number(v.estimatedValue) }) as never}
            columns={[
              { id: 'company', header: 'Company', accessorFn: (r) => r.company, cell: ({ row }) => <div><div className="font-medium">{row.original.company}</div><div className="text-xs text-muted-foreground">{row.original.contactPerson} · {row.original.industry}</div></div> },
              { id: 'needs', header: 'Business needs', accessorFn: (r) => r.businessNeeds, cell: ({ getValue }) => <span className="line-clamp-1 max-w-56 text-xs">{getValue()}</span> },
              { id: 'plan', header: 'Potential package', accessorFn: (r) => s.planName(r.planId) },
              { id: 'value', header: 'Est. contract value', accessorFn: (r) => r.estimatedValue, ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
              { id: 'owner', header: 'Sales owner', accessorFn: (r) => r.salesOwner },
              { id: 'close', header: 'Expected close', accessorFn: (r) => r.expectedClose, cell: ({ getValue }) => formatDate(getValue()) },
              { id: 'stage', header: 'Stage', accessorFn: (r) => r.stage, cell: ({ getValue }) => <StatusBadge status={getValue()} tone={getValue() === 'Lost' ? 'danger' : PROB[getValue() as SalesStage] === 100 ? 'success' : 'info'} /> },
            ]}
            fields={[
              { name: 'company', label: 'Company', required: true },
              { name: 'contactPerson', label: 'Contact person', required: true },
              { name: 'industry', label: 'Industry' },
              { name: 'companySize', label: 'Company size', type: 'select', options: ['1–10', '11–30', '31–50', '51–100', '100+'] },
              { name: 'businessNeeds', label: 'Business needs', type: 'textarea' },
              { name: 'planId', label: 'Potential package', type: 'select', options: s.plans.map((p) => ({ value: p.id, label: p.name })) },
              { name: 'estimatedValue', label: 'Estimated contract value (annual)', type: 'money' },
              { name: 'salesOwner', label: 'Sales owner', type: 'select', options: ['Rafi Hakim', 'Intan Permata'] },
              { name: 'stage', label: 'Sales stage', type: 'select', options: STAGES },
              { name: 'expectedClose', label: 'Expected closing date', type: 'date' },
              { name: 'source', label: 'Acquisition channel', type: 'select', options: ['Direct B2B Sales', 'Professional Networking', 'Consulting Industry Communities', 'Business Partnerships', 'Referral Programs', 'Industry Events', 'Product Demonstrations', 'Content Marketing', 'Website and Inbound Leads'] },
              { name: 'nextAction', label: 'Next action', full: true },
              { name: 'notes', label: 'Sales notes', type: 'textarea' },
            ]}
          />
        </div>
      </div>
    </>
  )
}
