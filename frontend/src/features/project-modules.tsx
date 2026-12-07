/**
 * Shared column + form definitions for project sub-modules, used both on the
 * global module pages and inside the project detail tabs.
 */
import { Link } from '@tanstack/react-router'
import { CheckCircle2, Send } from 'lucide-react'
import { CrudTable } from '@/components/common/crud'
import { right } from '@/components/common/data-table'
import { RiskLevel, StatusBadge, riskLabel } from '@/components/common/status-badge'
import { useInvalidate, useList } from '@/lib/api'
import { TODAY, formatDate, formatIDR, nowISO } from '@/lib/format'
import { useNames } from '@/lib/lookups'
import { db } from '@/lib/mock/db'
import { hasRole, useSession } from '@/lib/session'
import { DELIVERABLE_STATUSES, type Deliverable } from '@/lib/types'
import { STEPS, submitApproval } from '@/lib/workflows'
import { toast } from 'sonner'

const projectCol = (names: ReturnType<typeof useNames>, show: boolean) =>
  show
    ? [
        {
          id: 'project',
          header: 'Project',
          accessorFn: (r: { projectId: string }) => names.projectCode(r.projectId),
          cell: ({ row }: { row: { original: { projectId: string } } }) => (
            <Link to="/app/projects/$projectId" params={{ projectId: row.original.projectId }} className="text-xs font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
              {names.projectCode(row.original.projectId)}
            </Link>
          ),
        },
      ]
    : []

const NEXT_DELIVERABLE: Partial<Record<Deliverable['status'], Deliverable['status']>> = {
  Draft: 'Internal Review',
  'Internal Review': 'Approved Internally',
  'Revision Required': 'Internal Review',
  'Approved Internally': 'Submitted to Client',
  'Client Revision Required': 'Internal Review',
  'Submitted to Client': 'Accepted',
}

export function DeliverablesTable({ projectId }: { projectId?: string }) {
  const names = useNames()
  const milestones = useList('milestones').data
  const invalidate = useInvalidate()
  const { session } = useSession()
  const advance = (d: Deliverable, to: Deliverable['status']) => {
    const bump = to === 'Internal Review' && d.status !== 'Draft'
    const version = bump ? `v${(parseFloat(d.version.slice(1)) + 0.1).toFixed(1)}` : d.version
    db.update('deliverables', d.id, {
      status: to,
      version,
      clientAcceptedAt: to === 'Accepted' ? TODAY : d.clientAcceptedAt,
      history: [...d.history, { version, note: `Status → ${to}`, at: TODAY, by: session?.employeeId ?? '' }],
    })
    toast.success(`${d.name}: ${to}`)
    invalidate()
  }
  return (
    <CrudTable
      collection="deliverables"
      entityName="Deliverable"
      filter={projectId ? (d) => d.projectId === projectId : undefined}
      filters={[{ id: 'status', label: 'Status' }, ...(projectId ? [] : [{ id: 'project', label: 'Project' }])]}
      defaults={{ projectId, status: 'Draft', version: 'v0.1', feedback: '', history: [], type: 'Report' }}
      rowActions={[
        { label: 'Advance status', icon: <Send />, onClick: (d) => NEXT_DELIVERABLE[d.status] && advance(d, NEXT_DELIVERABLE[d.status]!), hidden: (d) => !NEXT_DELIVERABLE[d.status] },
        { label: 'Request revision', onClick: (d) => advance(d, d.status === 'Submitted to Client' ? 'Client Revision Required' : 'Revision Required'), hidden: (d) => !['Internal Review', 'Submitted to Client'].includes(d.status) },
        { label: 'Mark accepted by client', icon: <CheckCircle2 />, onClick: (d) => advance(d, 'Accepted'), hidden: (d) => d.status !== 'Submitted to Client' },
      ]}
      columns={[
        ...projectCol(names, !projectId),
        { id: 'name', header: 'Deliverable', accessorFn: (r) => r.name, cell: ({ row }) => <div><div className="font-medium">{row.original.name}</div><div className="text-xs text-muted-foreground">{row.original.type} · {row.original.version}</div></div> },
        { id: 'milestone', header: 'Milestone', accessorFn: (r) => milestones.find((m) => m.id === r.milestoneId)?.name ?? '—' },
        { id: 'pic', header: 'PIC', accessorFn: (r) => names.employee(r.picId) },
        { id: 'reviewer', header: 'Reviewer', accessorFn: (r) => names.employee(r.reviewerId) },
        { id: 'target', header: 'Target', accessorFn: (r) => r.targetDate, cell: ({ row }) => <span className={row.original.targetDate < TODAY && !['Accepted', 'Submitted to Client'].includes(row.original.status) ? 'text-destructive' : ''}>{formatDate(row.original.targetDate)}</span> },
        { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
        { id: 'accepted', header: 'Client acceptance', accessorFn: (r) => r.clientAcceptedAt ?? '', cell: ({ getValue }) => (getValue() ? formatDate(getValue()) : '—') },
      ]}
      fields={[
        { name: 'name', label: 'Deliverable name', required: true },
        { name: 'type', label: 'Type', type: 'select', options: ['Report', 'Memo', 'Model / Dataset', 'Design', 'Plan', 'Regulatory Document', 'Presentation'] },
        ...(projectId ? [] : [{ name: 'projectId', label: 'Project', type: 'select' as const, options: names.options.projects, required: true }]),
        { name: 'milestoneId', label: 'Milestone', type: 'select', options: milestones.filter((m) => !projectId || m.projectId === projectId).map((m) => ({ value: m.id, label: m.name })) },
        { name: 'picId', label: 'PIC', type: 'select', options: names.options.employees, required: true },
        { name: 'reviewerId', label: 'Reviewer', type: 'select', options: names.options.employees, required: true },
        { name: 'targetDate', label: 'Target delivery', type: 'date', required: true },
        { name: 'version', label: 'Version' },
        { name: 'status', label: 'Review status', type: 'select', options: DELIVERABLE_STATUSES },
        { name: 'feedback', label: 'Feedback', type: 'textarea' },
      ]}
    />
  )
}

export function CommunicationsTable({ projectId }: { projectId?: string }) {
  const names = useNames()
  const { session } = useSession()
  return (
    <CrudTable
      collection="communications"
      entityName="Communication"
      filter={projectId ? (d) => d.projectId === projectId : undefined}
      filters={[{ id: 'type', label: 'Type' }, ...(projectId ? [] : [{ id: 'project', label: 'Project' }])]}
      defaults={{ projectId, date: TODAY, type: 'Meeting Minutes', actionItems: [], recordedById: session?.employeeId }}
      beforeSave={(v, existing) => {
        const lines = (v.actionText as string[] | undefined) ?? []
        const actionItems = lines.map((text) => existing?.actionItems.find((a) => a.text === text) ?? { text, done: false })
        const { actionText, ...rest } = v
        void actionText
        return { ...(existing ? {} : { projectId, recordedById: session?.employeeId }), ...rest, actionItems } as never
      }}
      columns={[
        ...projectCol(names, !projectId),
        { id: 'date', header: 'Date', accessorFn: (r) => r.date, cell: ({ getValue }) => formatDate(getValue()) },
        { id: 'type', header: 'Type', accessorFn: (r) => r.type, cell: ({ getValue }) => <StatusBadge status={getValue()} tone="info" /> },
        { id: 'title', header: 'Subject', accessorFn: (r) => r.title, cell: ({ row }) => <div className="max-w-md"><div className="font-medium">{row.original.title}</div><div className="line-clamp-1 text-xs text-muted-foreground">{row.original.summary}</div></div> },
        { id: 'participants', header: 'Participants', accessorFn: (r) => r.participants, cell: ({ getValue }) => <span className="line-clamp-1 max-w-56 text-xs">{getValue()}</span> },
        { id: 'actions', header: 'Action items', accessorFn: (r) => r.actionItems.filter((a) => !a.done).length, cell: ({ row }) => `${row.original.actionItems.filter((a) => !a.done).length} open / ${row.original.actionItems.length}` },
        { id: 'by', header: 'Recorded by', accessorFn: (r) => names.employee(r.recordedById) },
      ]}
      fields={[
        { name: 'title', label: 'Subject', required: true, full: true },
        ...(projectId ? [] : [{ name: 'projectId', label: 'Project', type: 'select' as const, options: names.options.projects, required: true }]),
        { name: 'type', label: 'Type', type: 'select', options: ['Meeting', 'Meeting Minutes', 'Client Discussion', 'Client Feedback', 'Request for Information', 'Change Request', 'Client Approval'] },
        { name: 'date', label: 'Date', type: 'date', required: true },
        { name: 'participants', label: 'Participants', full: true },
        { name: 'summary', label: 'Summary / minutes', type: 'textarea', required: true },
        { name: 'actionText', label: 'Action items', type: 'lines' },
      ]}
    />
  )
}

export function RisksTable({ projectId }: { projectId?: string }) {
  const names = useNames()
  return (
    <CrudTable
      collection="risksIssues"
      entityName="Risk / issue"
      filter={projectId ? (d) => d.projectId === projectId : undefined}
      filters={[{ id: 'kind', label: 'Type' }, { id: 'level', label: 'Level' }, { id: 'status', label: 'Status' }, ...(projectId ? [] : [{ id: 'project', label: 'Project' }])]}
      defaults={{ projectId, kind: 'Risk', impact: 3, likelihood: 3, status: 'Open', category: 'Schedule', targetDate: TODAY }}
      beforeSave={(v, ex) => ({ ...(ex ? {} : { projectId }), ...v, impact: Number(v.impact), likelihood: Number(v.likelihood) }) as never}
      columns={[
        ...projectCol(names, !projectId),
        { id: 'kind', header: 'Type', accessorFn: (r) => r.kind, cell: ({ getValue }) => <StatusBadge status={getValue()} tone={getValue() === 'Issue' ? 'danger' : 'warning'} /> },
        { id: 'title', header: 'Description', accessorFn: (r) => r.title, cell: ({ row }) => <div className="max-w-md"><div className="font-medium">{row.original.title}</div><div className="line-clamp-1 text-xs text-muted-foreground">{row.original.mitigation}</div></div> },
        { id: 'category', header: 'Category', accessorFn: (r) => r.category },
        { id: 'level', header: 'Risk level', accessorFn: (r) => riskLabel(r.impact, r.likelihood), cell: ({ row }) => <RiskLevel impact={row.original.impact} likelihood={row.original.likelihood} /> },
        { id: 'pic', header: 'PIC', accessorFn: (r) => names.employee(r.picId) },
        { id: 'target', header: 'Target', accessorFn: (r) => r.targetDate, cell: ({ getValue }) => formatDate(getValue()) },
        { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
      ]}
      fields={[
        { name: 'title', label: 'Title', required: true, full: true },
        ...(projectId ? [] : [{ name: 'projectId', label: 'Project', type: 'select' as const, options: names.options.projects, required: true }]),
        { name: 'kind', label: 'Type', type: 'select', options: ['Risk', 'Issue'] },
        { name: 'category', label: 'Category', type: 'select', options: ['Schedule', 'Cost', 'Scope', 'Resource', 'Quality', 'Safety', 'Client'] },
        { name: 'impact', label: 'Impact (1–5)', type: 'select', options: ['1', '2', '3', '4', '5'] },
        { name: 'likelihood', label: 'Likelihood (1–5)', type: 'select', options: ['1', '2', '3', '4', '5'] },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'mitigation', label: 'Mitigation', type: 'textarea', required: true },
        { name: 'picId', label: 'PIC', type: 'select', options: names.options.employees, required: true },
        { name: 'targetDate', label: 'Target resolution', type: 'date' },
        { name: 'status', label: 'Status', type: 'select', options: ['Open', 'Mitigating', 'Monitoring', 'Closed'] },
      ]}
    />
  )
}

export function ChangeRequestsTable({ projectId }: { projectId?: string }) {
  const names = useNames()
  const { session } = useSession()
  const invalidate = useInvalidate()
  const projects = useList('projects').data
  const crs = useList('changeRequests').data
  const canSubmit = hasRole(session, 'Project Manager', 'Director')
  return (
    <CrudTable
      collection="changeRequests"
      entityName="Change request"
      canCreate={canSubmit}
      filter={projectId ? (d) => d.projectId === projectId : undefined}
      filters={[{ id: 'status', label: 'Status' }, ...(projectId ? [] : [{ id: 'project', label: 'Project' }])]}
      defaults={{ projectId, status: 'Draft', costImpact: 0, scheduleImpactDays: 0, date: TODAY, history: [] }}
      beforeSave={(v, ex) => {
        if (ex) return v as never
        const pid = (v.projectId as string) ?? projectId
        const code = projects.find((p) => p.id === pid)?.code.replace('PRJ-', '') ?? 'X'
        const n = crs.filter((c) => c.projectId === pid).length + 1
        return { ...v, projectId: pid, number: `CR-${code}-${String(n).padStart(2, '0')}`, requestedById: session?.employeeId, date: TODAY, status: 'Draft', history: [{ at: TODAY, by: session?.userName ?? '', action: 'Created' }] } as never
      }}
      rowActions={[
        {
          label: 'Submit for approval',
          icon: <Send />,
          hidden: (c) => c.status !== 'Draft',
          onClick: (c) => {
            db.update('changeRequests', c.id, { status: 'Pending Approval', history: [...c.history, { at: TODAY, by: session?.userName ?? '', action: 'Submitted' }] })
            submitApproval({ entityType: 'changeRequest', entityId: c.id, projectId: c.projectId, title: `${c.number} — ${c.title}`, amount: c.costImpact, requestedById: session?.employeeId ?? '', steps: STEPS.changeRequest() })
            toast.success('Submitted for approval', { description: 'Finance → Director' })
            invalidate()
          },
        },
        {
          label: 'Mark implemented',
          icon: <CheckCircle2 />,
          hidden: (c) => c.status !== 'Approved',
          onClick: (c) => {
            db.update('changeRequests', c.id, { status: 'Implemented', history: [...c.history, { at: nowISO().slice(0, 10), by: session?.userName ?? '', action: 'Implemented' }] })
            invalidate()
          },
        },
      ]}
      columns={[
        ...projectCol(names, !projectId),
        { id: 'number', header: 'No.', accessorFn: (r) => r.number, cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> },
        { id: 'title', header: 'Change', accessorFn: (r) => r.title, cell: ({ row }) => <div className="max-w-sm"><div className="font-medium">{row.original.title}</div><div className="line-clamp-1 text-xs text-muted-foreground">{row.original.reason}</div></div> },
        { id: 'by', header: 'Requested by', accessorFn: (r) => names.employee(r.requestedById) },
        { id: 'cost', header: 'Cost impact', accessorFn: (r) => r.costImpact, ...right, cell: ({ getValue }) => formatIDR(getValue()) },
        { id: 'schedule', header: 'Schedule', accessorFn: (r) => r.scheduleImpactDays, ...right, cell: ({ getValue }) => (getValue() ? `+${getValue()} days` : '—') },
        { id: 'resource', header: 'Resources', accessorFn: (r) => r.resourceImpact, cell: ({ getValue }) => <span className="line-clamp-1 max-w-48 text-xs">{getValue()}</span> },
        { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
        { id: 'history', header: 'History', accessorFn: (r) => r.history.length, cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.history.map((h) => h.action).join(' → ')}</span> },
      ]}
      fields={[
        { name: 'title', label: 'Title', required: true, full: true },
        ...(projectId ? [] : [{ name: 'projectId', label: 'Project', type: 'select' as const, options: names.options.projects, required: true }]),
        { name: 'description', label: 'Description', type: 'textarea', required: true },
        { name: 'reason', label: 'Reason', type: 'textarea', required: true },
        { name: 'costImpact', label: 'Cost impact', type: 'money' },
        { name: 'scheduleImpactDays', label: 'Schedule impact (days)', type: 'number' },
        { name: 'resourceImpact', label: 'Resource impact', full: true },
      ]}
    />
  )
}
