import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApprovalActions, ApprovalTimeline } from '@/components/common/approval-panel'
import { EmptyState, PageHeader } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { formatDate, formatIDR } from '@/lib/format'
import { useNames } from '@/lib/lookups'
import { useWorkspace } from '@/lib/session'
import type { Approval } from '@/lib/types'
import { currentStep } from '@/lib/workflows'

export const Route = createFileRoute('/app/approvals')({ component: Approvals })

const TYPE_LABEL: Record<Approval['entityType'], string> = {
  budget: 'Project budget',
  expense: 'Expense',
  invoice: 'Invoice',
  resourceRequest: 'Resource allocation',
  changeRequest: 'Change request',
  timesheet: 'Timesheet',
}

function entityLink(a: Approval) {
  switch (a.entityType) {
    case 'budget':
      return { to: '/app/finance/budgets/$projectId', params: { projectId: a.projectId ?? '' } }
    case 'invoice':
      return { to: '/app/finance/invoices/$invoiceId', params: { invoiceId: a.entityId } }
    case 'expense':
      return { to: '/app/finance/expenses' }
    case 'resourceRequest':
      return { to: '/app/projects/resources' }
    case 'changeRequest':
      return { to: '/app/projects/change-requests' }
    default:
      return { to: '/app' }
  }
}

function Approvals() {
  const session = useWorkspace()
  const names = useNames()
  const approvals = useList('approvals').data.slice().sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
  const [tab, setTab] = useState('mine')
  const mine = approvals.filter((a) => a.status === 'Pending' && currentStep(a)?.role === session.role)
  const pending = approvals.filter((a) => a.status === 'Pending')
  const done = approvals.filter((a) => a.status !== 'Pending')

  const list = (rows: Approval[], empty: string) =>
    rows.length === 0 ? (
      <EmptyState title={empty} description="Approval routing follows PRD §10: budget → Finance → Director, invoices → PM → Finance → Director, expenses by threshold." />
    ) : (
      <div className="flex flex-col gap-3">
        {rows.map((a) => {
          const link = entityLink(a)
          return (
            <Card key={a.id} size="sm">
              <CardContent className="grid gap-4 md:grid-cols-[1fr_320px]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">{TYPE_LABEL[a.entityType]}</span>
                    <StatusBadge status={a.status} />
                    {a.status === 'Pending' && <span className="text-xs text-muted-foreground">Waiting: {currentStep(a)?.role}</span>}
                  </div>
                  <Link {...(link as { to: '/app' })} className="mt-1.5 block font-medium hover:underline">
                    {a.title}
                  </Link>
                  {a.description && <p className="mt-1 text-xs text-muted-foreground">{a.description}</p>}
                  <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-xs sm:grid-cols-4">
                    <div>
                      <dt className="text-muted-foreground">Amount</dt>
                      <dd className="font-medium tabular-nums">{a.amount ? formatIDR(a.amount) : '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Project</dt>
                      <dd className="truncate font-medium">{names.projectCode(a.projectId)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Requested by</dt>
                      <dd className="truncate font-medium">{names.employee(a.requestedById)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Requested</dt>
                      <dd className="font-medium">{formatDate(a.requestedAt)}</dd>
                    </div>
                  </dl>
                  <div className="mt-4">
                    <ApprovalActions approval={a} />
                  </div>
                </div>
                <div className="border-t pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-4">
                  <ApprovalTimeline approval={a} />
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    )

  return (
    <>
      <PageHeader title="Approvals" description={`Business approval & control inbox. You are acting as ${session.role}.`} />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="mine">Waiting for me ({mine.length})</TabsTrigger>
          <TabsTrigger value="pending">All pending ({pending.length})</TabsTrigger>
          <TabsTrigger value="done">History ({done.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="mine" className="mt-4">{list(mine, 'Nothing waiting for your decision')}</TabsContent>
        <TabsContent value="pending" className="mt-4">{list(pending, 'No pending approvals')}</TabsContent>
        <TabsContent value="done" className="mt-4">{list(done, 'No decided approvals yet')}</TabsContent>
      </Tabs>
    </>
  )
}
