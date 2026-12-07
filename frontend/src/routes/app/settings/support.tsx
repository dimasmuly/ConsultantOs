import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Plus, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { FormDialog } from '@/components/common/form-dialog'
import { EmptyState, PageHeader, Section } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList, useMutations } from '@/lib/api'
import { formatDate, nowISO } from '@/lib/format'
import { useWorkspace } from '@/lib/session'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/app/settings/support')({ component: Support })

function Support() {
  const session = useWorkspace()
  const tenant = useList('tenants').data.find((t) => t.id === session.tenantId)
  const tickets = useList('supportTickets').data.filter((t) => t.customerId === tenant?.customerId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const m = useMutations('supportTickets')
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState<string>()
  const [reply, setReply] = useState('')
  const t = tickets.find((x) => x.id === sel) ?? tickets[0]
  return (
    <>
      <PageHeader title="Help & Support" description="Ask the ConsultingOS team for help, report issues or request features. Tickets go to the SaaS provider's support desk." actions={<Button onClick={() => setOpen(true)}><Plus /> New ticket</Button>} />
      {tickets.length === 0 ? (
        <EmptyState title="No tickets yet" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <ul className="flex flex-col gap-2">
            {tickets.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => setSel(x.id)} className={cn('w-full rounded-lg border p-3 text-left hover:bg-muted', t?.id === x.id && 'border-primary bg-primary/5')}>
                  <div className="flex items-center justify-between text-xs text-muted-foreground"><span className="font-mono">{x.number}</span><StatusBadge status={x.status} /></div>
                  <div className="mt-1 text-sm font-medium">{x.subject}</div>
                  <div className="text-xs text-muted-foreground">{x.category} · {formatDate(x.updatedAt)}</div>
                </button>
              </li>
            ))}
          </ul>
          {t && (
            <Section title={t.subject} description={`${t.number} · ${t.category} · priority ${t.priority} · assigned to ${t.assignee}`}>
              <div className="flex flex-col gap-3">
                {t.messages.map((msg, i) => (
                  <div key={i} className={cn('max-w-[85%] rounded-lg px-3 py-2 text-sm', msg.from === 'customer' ? 'self-end bg-primary text-primary-foreground' : 'bg-muted')}>
                    <div className="text-xs opacity-75">{msg.author} · {formatDate(msg.at, 'd MMM HH:mm')}</div>
                    {msg.body}
                  </div>
                ))}
              </div>
              {!['Closed'].includes(t.status) && (
                <div className="mt-4 flex gap-2">
                  <Textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply…" rows={2} />
                  <Button disabled={!reply} onClick={() => { m.update(t.id, { messages: [...t.messages, { author: session.userName, from: 'customer', body: reply, at: nowISO() }], status: t.status === 'Waiting for Customer' ? 'In Progress' : t.status, updatedAt: nowISO() }, 'Reply sent'); setReply('') }}>
                    <Send />
                  </Button>
                </div>
              )}
            </Section>
          )}
        </div>
      )}
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="New support ticket"
        fields={[
          { name: 'subject', label: 'Subject', required: true, full: true },
          { name: 'category', label: 'Category', type: 'select', options: ['Customer Issue', 'Product Guidance', 'Feature Request', 'Customer Feedback', 'Billing'], required: true },
          { name: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High', 'Urgent'] },
          { name: 'body', label: 'Description', type: 'textarea', required: true },
        ]}
        initial={{ category: 'Customer Issue', priority: 'Medium' }}
        onSubmit={async (v) => {
          const r = await m.create({ number: `SUP-${1050 + Math.floor(Math.random() * 900)}`, customerId: tenant?.customerId, subject: v.subject, category: v.category, priority: v.priority, status: 'Open', assignee: 'Unassigned', reporter: session.userName, createdAt: nowISO(), updatedAt: nowISO(), messages: [{ author: session.userName, from: 'customer', body: String(v.body), at: nowISO() }] } as never, 'Ticket submitted')
          setSel(r.id)
        }}
      />
    </>
  )
}
