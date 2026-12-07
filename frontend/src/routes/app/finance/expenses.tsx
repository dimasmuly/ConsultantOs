import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Check, Paperclip, Send, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { EntityApproval } from '@/components/common/approval-panel'
import { CrudTable } from '@/components/common/crud'
import { right } from '@/components/common/data-table'
import { DetailList, PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useInvalidate, useList } from '@/lib/api'
import { activeBudget } from '@/lib/calc'
import { TODAY, formatDate, formatIDR, formatIDRCompact, sum } from '@/lib/format'
import { db } from '@/lib/mock/db'
import { useNames, useSettings } from '@/lib/lookups'
import { hasRole, useWorkspace } from '@/lib/session'
import type { Expense } from '@/lib/types'
import { expenseSteps, submitApproval } from '@/lib/workflows'

export const Route = createFileRoute('/app/finance/expenses')({ component: Expenses })

function Expenses() {
  const session = useWorkspace()
  const names = useNames()
  const settings = useSettings()
  const invalidate = useInvalidate()
  const expenses = useList('expenses').data
  const budgets = useList('budgets').data
  const members = useList('projectMembers').data
  // labor is costed from timesheets, never claimed as an expense
  const laborCategory = useList('costCategories').data.find((c) => c.code === 'LAB')?.id
  const [view, setView] = useState<Expense | null>(null)
  const isFinance = hasRole(session, 'Finance', 'Director')
  const mineOnly = !hasRole(session, 'Finance', 'Director', 'Project Manager')
  const scope = (e: Expense) => !mineOnly || e.submittedById === session.employeeId

  const submit = (e: Expense) => {
    if (!e.hasReceipt) {
      db.update('expenses', e.id, { status: 'Returned' })
      toast.error('Returned — proof of transaction is required')
      invalidate()
      return
    }
    const ab = activeBudget(e.projectId, budgets)
    const line = ab?.lines.find((l) => l.categoryId === e.categoryId)
    const spent = sum(expenses.filter((x) => x.projectId === e.projectId && x.categoryId === e.categoryId && ['Approved', 'Paid'].includes(x.status)), (x) => x.amount)
    const outOfBudget = e.outOfBudget || !line || spent + e.amount > line.amount
    db.update('expenses', e.id, { status: 'Pending Approval', outOfBudget })
    const steps = expenseSteps(e.amount, outOfBudget, settings)
    submitApproval({ entityType: 'expense', entityId: e.id, projectId: e.projectId, title: `EXP — ${e.description}`, amount: e.amount, requestedById: e.submittedById, steps, description: outOfBudget ? 'Out-of-budget expense requires Finance and Director approval.' : undefined })
    toast.success('Submitted for approval', { description: steps.map((s) => s.role).join(' → ') })
    invalidate()
  }

  const myProjects = session.role === 'Employee' ? members.filter((m) => m.employeeId === session.employeeId).map((m) => m.projectId) : null
  const scoped = expenses.filter(scope)
  const viewing = view ? (expenses.find((x) => x.id === view.id) ?? view) : null

  return (
    <>
      <PageHeader
        title="Expense Management"
        description={`Every expense records project, category, submitter, date, amount, description, proof, validation status and approval. Thresholds: ≤ ${formatIDRCompact(settings?.expenseLevel1)} PM · ≤ ${formatIDRCompact(settings?.expenseLevel2)} + Finance · above + Director · out-of-budget → Finance & Director.`}
      />
      <StatGrid cols={4}>
        <StatCard label="Approved & paid" value={formatIDRCompact(sum(scoped.filter((e) => ['Approved', 'Paid'].includes(e.status)), (e) => e.amount))} />
        <StatCard label="Pending approval" value={scoped.filter((e) => e.status === 'Pending Approval').length} hint={formatIDRCompact(sum(scoped.filter((e) => e.status === 'Pending Approval'), (e) => e.amount))} tone="warning" />
        <StatCard label="Out of budget" value={scoped.filter((e) => e.outOfBudget).length} tone="danger" />
        <StatCard label="Returned (incomplete)" value={scoped.filter((e) => e.status === 'Returned').length} />
      </StatGrid>
      <div className="mt-6">
        <CrudTable
          collection="expenses"
          entityName="Expense"
          filter={scope}
          filters={[{ id: 'project', label: 'Project' }, { id: 'category', label: 'Category' }, { id: 'status', label: 'Status' }]}
          onRowClick={(e) => setView(e)}
          canEdit
          canDelete={isFinance}
          defaults={{ date: TODAY, status: 'Draft', hasReceipt: true, outOfBudget: false, emergency: false, submittedById: session.employeeId }}
          beforeSave={(v, ex) => ({ ...v, amount: Number(v.amount), ...(ex ? {} : { submittedById: session.employeeId, status: 'Draft', number: `EXP-${TODAY.slice(2, 4)}${TODAY.slice(5, 7)}-${String(expenses.length + 1).padStart(3, '0')}` }) }) as never}
          rowActions={[
            { label: 'Submit for approval', icon: <Send />, onClick: submit, hidden: (e) => !['Draft', 'Returned'].includes(e.status) },
            { label: 'Return (incomplete proof)', icon: <Undo2 />, onClick: (e) => { db.update('expenses', e.id, { status: 'Returned' }); invalidate() }, hidden: (e) => !isFinance || e.status !== 'Pending Approval' },
            { label: 'Mark as paid', icon: <Check />, onClick: (e) => { db.update('expenses', e.id, { status: 'Paid' }); invalidate(); toast.success('Marked as paid') }, hidden: (e) => !isFinance || e.status !== 'Approved' },
          ]}
          columns={[
            { id: 'number', header: 'No.', accessorFn: (r) => r.number, cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> },
            { id: 'date', header: 'Date', accessorFn: (r) => r.date, cell: ({ getValue }) => formatDate(getValue()) },
            { id: 'project', header: 'Project', accessorFn: (r) => names.projectCode(r.projectId) },
            { id: 'category', header: 'Category', accessorFn: (r) => names.category(r.categoryId) },
            { id: 'description', header: 'Description', accessorFn: (r) => r.description, cell: ({ row }) => <div className="max-w-72"><div className="line-clamp-1">{row.original.description}</div><div className="flex gap-1.5 text-xs text-muted-foreground">{names.employee(row.original.submittedById)}{row.original.hasReceipt && <Paperclip className="size-3" />}{row.original.emergency && <span className="text-destructive">emergency</span>}</div></div> },
            { id: 'amount', header: 'Amount', accessorFn: (r) => r.amount, ...right, cell: ({ getValue }) => formatIDR(getValue()) },
            { id: 'budget', header: 'Budget', accessorFn: (r) => (r.outOfBudget ? 'Out of budget' : 'Within budget'), cell: ({ getValue }) => <StatusBadge status={getValue()} tone={getValue() === 'Out of budget' ? 'danger' : 'neutral'} /> },
            { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
          ]}
          fields={[
            { name: 'projectId', label: 'Project', type: 'select', options: myProjects ? names.options.projects.filter((p) => myProjects.includes(p.value)) : names.options.projects, required: true },
            { name: 'categoryId', label: 'Cost category', type: 'select', options: names.options.categories.filter((c) => c.value !== laborCategory), required: true },
            { name: 'date', label: 'Date', type: 'date', required: true },
            { name: 'amount', label: 'Amount', type: 'money', required: true, min: 1 },
            { name: 'description', label: 'Description', type: 'textarea', required: true },
            { name: 'hasReceipt', label: 'Proof of transaction attached', type: 'switch' },
            { name: 'emergency', label: 'Emergency expense (must be documented)', type: 'switch' },
          ]}
        />
      </div>
      <Sheet open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {viewing && (
            <>
              <SheetHeader>
                <SheetTitle>{viewing.description}</SheetTitle>
                <SheetDescription>{viewing.number}</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-6 px-4 pb-6">
                <DetailList
                  items={[
                    ['Project', names.project(viewing.projectId)],
                    ['Category', names.category(viewing.categoryId)],
                    ['Amount', formatIDR(viewing.amount)],
                    ['Date', formatDate(viewing.date)],
                    ['Submitted by', names.employee(viewing.submittedById)],
                    ['Proof', viewing.hasReceipt ? 'Attached' : 'Missing'],
                    ['Budget', viewing.outOfBudget ? 'Out of budget' : 'Within budget'],
                    ['Status', <StatusBadge status={viewing.status} />],
                  ]}
                />
                <div>
                  <h4 className="mb-2 text-sm font-semibold">Approval</h4>
                  <EntityApproval entityType="expense" entityId={viewing.id} />
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
