import { useState } from 'react'
import { Check, Clock, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useInvalidate, useList } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { useSession } from '@/lib/session'
import type { Approval, ApprovalEntity } from '@/lib/types'
import { canAct, decide } from '@/lib/workflows'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { StatusBadge } from './status-badge'

export function ApprovalTimeline({ approval }: { approval: Approval }) {
  return (
    <ol className="flex flex-col gap-3">
      {approval.steps.map((s, i) => (
        <li key={i} className="flex gap-3">
          <span
            className={cn(
              'mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full ring-1 ring-inset',
              s.status === 'Approved' && 'bg-success/12 text-success ring-success/30',
              s.status === 'Rejected' && 'bg-destructive/10 text-destructive ring-destructive/30',
              s.status === 'Pending' && 'bg-warning/15 text-warning ring-warning/30',
              s.status === 'Waiting' && 'bg-muted text-muted-foreground ring-border',
            )}
          >
            {s.status === 'Approved' ? <Check className="size-3.5" /> : s.status === 'Rejected' ? <X className="size-3.5" /> : <Clock className="size-3.5" />}
          </span>
          <div className="min-w-0 text-sm">
            <div className="font-medium">
              {s.label} <span className="font-normal text-muted-foreground">· {s.role}</span>
            </div>
            <div className="text-xs text-muted-foreground">
              {s.decidedBy ? `${s.status} by ${s.decidedBy} · ${formatDate(s.decidedAt, 'd MMM yyyy HH:mm')}` : s.status === 'Pending' ? 'Awaiting decision' : 'Waiting for previous step'}
            </div>
            {s.note && <div className="mt-1 rounded-md bg-muted px-2 py-1 text-xs">“{s.note}”</div>}
          </div>
        </li>
      ))}
    </ol>
  )
}

export function ApprovalActions({ approval, compact }: { approval: Approval; compact?: boolean }) {
  const { session } = useSession()
  const invalidate = useInvalidate()
  const [note, setNote] = useState('')
  if (!session || session.mode !== 'workspace') return null
  if (!canAct(approval, session.role)) return null
  const act = (d: 'Approved' | 'Rejected') => {
    decide(approval, d, session.userName, note || undefined)
    toast.success(d === 'Approved' ? 'Approved' : 'Rejected', { description: approval.title })
    setNote('')
    invalidate()
  }
  return (
    <div className={cn('flex flex-col gap-2', compact && 'flex-row items-center')}>
      {!compact && <Textarea placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />}
      <div className="flex gap-2">
        <Button size="sm" onClick={() => act('Approved')}>
          <Check />
          Approve
        </Button>
        <Button size="sm" variant="outline" onClick={() => act('Rejected')}>
          <X />
          Reject
        </Button>
      </div>
    </div>
  )
}

/** Shows the latest approval for an entity with timeline + actions. */
export function EntityApproval({ entityType, entityId }: { entityType: ApprovalEntity; entityId: string }) {
  const { data } = useList('approvals')
  const approval = data.filter((a) => a.entityType === entityType && a.entityId === entityId).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))[0]
  if (!approval) return <p className="text-sm text-muted-foreground">Not submitted for approval yet.</p>
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Requested {formatDate(approval.requestedAt, 'd MMM yyyy HH:mm')}</span>
        <StatusBadge status={approval.status} />
      </div>
      <ApprovalTimeline approval={approval} />
      <ApprovalActions approval={approval} />
    </div>
  )
}
