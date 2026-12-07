import { cn } from '@/lib/utils'

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary'

const TONES: Record<Tone, string[]> = {
  success: ['Active', 'Approved', 'Paid', 'Completed', 'Accepted', 'Done', 'Resolved', 'Published', 'Confirmed', 'On Track', 'Low', 'Won', 'Allocated', 'HR Validated', 'Optimal', 'Implemented', 'Validated', 'Fully Allocated'],
  warning: ['Pending', 'Pending Approval', 'Trial', 'In Review', 'Internal Review', 'Under Review', 'Submitted', 'Partially Paid', 'Waiting for Customer', 'Medium', 'At Risk', 'Revision Required', 'Client Revision Required', 'On Hold', 'Mitigating', 'Monitoring', 'Manager Reviewed', 'Pending Review', 'Revised', 'Provisioning', 'Waiting'],
  danger: ['Overdue', 'Rejected', 'Cancelled', 'Suspended', 'Past Due', 'Delayed', 'High', 'Urgent', 'Off Track', 'Overallocated', 'Lost', 'Blocked', 'Returned', 'Deactivated', 'Void', 'Refunded', 'Critical', 'Terminated', 'Resigned'],
  info: ['In Progress', 'Sent', 'Planning', 'Approved Internally', 'Submitted to Client', 'Open', 'Proposed', 'Issued', 'Registered', 'Ongoing', 'Planned', 'Negotiation', 'Proposal', 'Available', 'Qualified', 'In Review ', 'On Leave'],
  neutral: ['Draft', 'Not Started', 'To Do', 'Closed', 'Superseded', 'Prospect', 'Lead', 'Inactive', 'Invited', 'N/A', 'Disabled'],
  primary: [],
}

const LOOKUP = new Map<string, Tone>()
for (const [tone, list] of Object.entries(TONES) as [Tone, string[]][]) for (const s of list) LOOKUP.set(s, tone)

const CLASSES: Record<Tone, string> = {
  success: 'bg-success/12 text-success ring-success/25',
  warning: 'bg-warning/15 text-[color-mix(in_oklch,var(--warning),black_25%)] dark:text-warning ring-warning/30',
  danger: 'bg-destructive/10 text-destructive ring-destructive/25',
  info: 'bg-info/12 text-info ring-info/25',
  neutral: 'bg-muted text-muted-foreground ring-border',
  primary: 'bg-primary/10 text-primary ring-primary/25',
}

export function toneOf(status: string): Tone {
  return LOOKUP.get(status) ?? 'neutral'
}

export function StatusBadge({ status, tone, className }: { status: string; tone?: Tone; className?: string }) {
  const t = tone ?? toneOf(status)
  return (
    <span className={cn('inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap ring-1 ring-inset', CLASSES[t], className)}>
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {status}
    </span>
  )
}

export function RiskLevel({ impact, likelihood }: { impact: number; likelihood: number }) {
  const score = impact * likelihood
  const label = score >= 15 ? 'Critical' : score >= 9 ? 'High' : score >= 5 ? 'Medium' : 'Low'
  return <StatusBadge status={`${label} (${score})`} tone={toneOf(label === 'Critical' ? 'Critical' : label)} />
}

export function riskLabel(impact: number, likelihood: number) {
  const score = impact * likelihood
  return score >= 15 ? 'Critical' : score >= 9 ? 'High' : score >= 5 ? 'Medium' : 'Low'
}
