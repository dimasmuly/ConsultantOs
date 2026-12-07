import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { DetailList, EmptyState, PageHeader, Section } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useSaas } from '@/features/saas'
import { useMutations } from '@/lib/api'
import { formatDate, nowISO } from '@/lib/format'
import { useSession } from '@/lib/session'
import type { SupportTicket } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/provider/support/$ticketId')({ component: Ticket })

const STATUSES: SupportTicket['status'][] = ['Open', 'In Progress', 'Waiting for Customer', 'Resolved', 'Closed']

function Ticket() {
  const { ticketId } = Route.useParams()
  const s = useSaas()
  const { session } = useSession()
  const m = useMutations('supportTickets')
  const [reply, setReply] = useState('')
  const t = s.tickets.find((x) => x.id === ticketId)
  if (!t) return <EmptyState title="Ticket not found" />
  const send = (status?: SupportTicket['status']) => {
    m.update(t.id, { messages: [...t.messages, { author: session?.userName ?? 'Support', from: 'staff', body: reply, at: nowISO() }], status: status ?? (t.status === 'Open' ? 'In Progress' : t.status), updatedAt: nowISO() }, 'Reply sent')
    setReply('')
  }
  return (
    <>
      <PageHeader back={{ to: '/provider/support', label: 'Customer Support' }} title={t.subject} description={`${t.number} · ${s.customerName(t.customerId)}`} meta={<><StatusBadge status={t.status} /><StatusBadge status={t.priority} /></>} />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Section title="Conversation">
          <div className="flex flex-col gap-3">
            {t.messages.map((msg, i) => (
              <div key={i} className={cn('max-w-[85%] rounded-lg px-3 py-2 text-sm', msg.from === 'staff' ? 'self-end bg-primary text-primary-foreground' : 'bg-muted')}>
                <div className="text-xs opacity-75">{msg.author} · {formatDate(msg.at, 'd MMM HH:mm')}</div>
                {msg.body}
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <Textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply to customer…" rows={3} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" disabled={!reply} onClick={() => send('Waiting for Customer')}>Reply & wait for customer</Button>
              <Button disabled={!reply} onClick={() => send()}><Send /> Send</Button>
            </div>
          </div>
        </Section>
        <Section title="Ticket details">
          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">Status
              <Select value={t.status} onValueChange={(v) => m.update(t.id, { status: v as SupportTicket['status'], updatedAt: nowISO() }, 'Status updated')}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">Priority
              <Select value={t.priority} onValueChange={(v) => m.update(t.id, { priority: v as SupportTicket['priority'] }, 'Priority updated')}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{['Low', 'Medium', 'High', 'Urgent'].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">Assignee
              <Select value={t.assignee} onValueChange={(v) => m.update(t.id, { assignee: v }, 'Assigned')}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                <SelectContent>{['Bagus Aditya', 'Nina Lestari', 'Ayu Kartini', 'Wahyu Firmansyah', 'Rafi Hakim', 'Unassigned'].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
              </Select>
            </label>
            <DetailList cols={1} items={[['Customer', <Link to="/provider/customers/$customerId" params={{ customerId: t.customerId }} className="text-primary hover:underline">{s.customerName(t.customerId)}</Link>], ['Reporter', t.reporter], ['Category', t.category], ['Created', formatDate(t.createdAt, 'd MMM yyyy HH:mm')]]} />
          </div>
        </Section>
      </div>
    </>
  )
}
