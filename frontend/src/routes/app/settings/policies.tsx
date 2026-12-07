import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormDialog, type FieldConfig } from '@/components/common/form-dialog'
import { DetailList, EmptyState, PageHeader, Section } from '@/components/common/page'
import { useMutations } from '@/lib/api'
import { formatIDR } from '@/lib/format'
import { useSettings } from '@/lib/lookups'
import { hasRole, useWorkspace } from '@/lib/session'

export const Route = createFileRoute('/app/settings/policies')({ component: Policies })

type Group = { key: string; title: string; description: string; fields: FieldConfig[]; render: () => [string, React.ReactNode][] }

function Policies() {
  const s = useSettings()
  const session = useWorkspace()
  const m = useMutations('workspaceSettings')
  const [editing, setEditing] = useState<Group | null>(null)
  if (!s) return <EmptyState title="Workspace not configured" />
  const canEdit = hasRole(session, 'Workspace Admin', 'Director', 'Finance', 'HR')
  const groups: Group[] = [
    { key: 'people', title: 'People performance', description: 'Evaluation cycle (initially monthly).', fields: [{ name: 'evaluationCycle', label: 'Evaluation cycle', type: 'select', options: ['Monthly', 'Quarterly', 'Semi-Annual', 'Annual'] }], render: () => [['Evaluation cycle', s.evaluationCycle], ['Scoring scale', '1–5, weighted by position KPI weights']] },
    { key: 'resource', title: 'Resource allocation', description: 'Thresholds for Available / Optimal / Overallocated.', fields: [{ name: 'allocationAvailableMax', label: 'Available up to (%)', type: 'percent' }, { name: 'allocationOptimalMax', label: 'Optimal up to (%)', type: 'percent' }], render: () => [['Available', `0–${s.allocationAvailableMax}%`], ['Optimal / fully allocated', `${s.allocationAvailableMax + 1}–${s.allocationOptimalMax}%`], ['Overallocated', `> ${s.allocationOptimalMax}%`]] },
    { key: 'expense', title: 'Expense approval thresholds', description: 'Delegation of authority (illustrative values — final policy pending).', fields: [{ name: 'expenseLevel1', label: 'PM approval up to', type: 'money' }, { name: 'expenseLevel2', label: 'Finance approval up to', type: 'money' }], render: () => [['Project Manager', `≤ ${formatIDR(s.expenseLevel1)}`], ['+ Finance', `≤ ${formatIDR(s.expenseLevel2)}`], ['+ Director', `> ${formatIDR(s.expenseLevel2)}`], ['Out of budget', 'Finance + Director']] },
    { key: 'finance', title: 'Financial policy', description: 'Revenue recognition, overhead and tax.', fields: [{ name: 'revenueRecognition', label: 'Revenue recognition', type: 'select', options: ['Milestone', 'Percentage of Completion'] }, { name: 'overheadMethod', label: 'Default overhead method', type: 'select', options: ['Working Hours', 'Headcount', 'Project Value', 'Direct Cost', 'Fixed', 'Manual'] }, { name: 'defaultTaxRate', label: 'Default VAT (%)', type: 'percent' }], render: () => [['Revenue recognition', s.revenueRecognition], ['Overhead allocation', s.overheadMethod], ['VAT', `${s.defaultTaxRate}%`], ['Labor cost', 'Approved hours × internal cost rate']] },
    { key: 'timesheet', title: 'Timesheet policy', description: 'Submission and approval rules.', fields: [{ name: 'timesheetPolicy', label: 'Policy', type: 'textarea' }], render: () => [['Policy', s.timesheetPolicy]] },
  ]
  return (
    <>
      <PageHeader title="Business Policies" description="Each company can configure its own policies, thresholds and workflows. Values here drive approvals and indicators across modules." />
      <div className="grid gap-4 md:grid-cols-2">
        {groups.map((g) => (
          <Section key={g.key} title={g.title} description={g.description} actions={canEdit && <Button size="sm" variant="outline" onClick={() => setEditing(g)}><Pencil /> Edit</Button>}>
            <DetailList cols={2} items={g.render()} />
          </Section>
        ))}
      </div>
      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title={`Edit ${editing?.title.toLowerCase() ?? ''}`}
        fields={editing?.fields ?? []}
        initial={s as unknown as Record<string, unknown>}
        onSubmit={(v) => {
          const patch: Record<string, unknown> = { ...v }
          for (const f of editing?.fields ?? []) if (['money', 'percent', 'number'].includes(f.type ?? '')) patch[f.name] = Number(v[f.name])
          return m.update(s.id, patch as never, 'Policy updated')
        }}
      />
    </>
  )
}
