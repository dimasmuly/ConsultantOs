import { createFileRoute, Link } from '@tanstack/react-router'
import { Checkbox } from '@/components/ui/checkbox'
import { Meter, PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useSaas } from '@/features/saas'
import { useList, useMutations } from '@/lib/api'
import { TODAY, formatDate } from '@/lib/format'

export const Route = createFileRoute('/provider/onboarding')({ component: Onboarding })

function Onboarding() {
  const s = useSaas()
  const obs = useList('onboardings').data
  const m = useMutations('onboardings')
  const done = (o: (typeof obs)[number]) => o.steps.filter((x) => x.done).length
  const active = obs.filter((o) => done(o) < o.steps.length)
  return (
    <>
      <PageHeader title="Customer Onboarding" description="Repeatable 10-step onboarding: register → verify → confirm subscription → activate workspace → assign admin → organization → employee data → configure modules & policies → training → go-live." />
      <StatGrid cols={3}>
        <StatCard label="In progress" value={active.length} />
        <StatCard label="Completed" value={obs.length - active.length} tone="success" />
        <StatCard label="Past target go-live" value={active.filter((o) => o.targetGoLive < TODAY).length} tone="warning" />
      </StatGrid>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {obs
          .slice()
          .sort((a, b) => done(a) - done(b))
          .map((o) => (
            <Section
              key={o.id}
              title={<Link to="/provider/customers/$customerId" params={{ customerId: o.customerId }} className="hover:underline">{s.customerName(o.customerId)}</Link>}
              description={`Owner ${o.owner} · started ${formatDate(o.startedAt)} · target go-live ${formatDate(o.targetGoLive)}`}
              actions={<StatusBadge status={done(o) === o.steps.length ? 'Completed' : o.targetGoLive < TODAY ? 'Delayed' : 'In Progress'} />}
            >
              <Meter value={done(o)} max={o.steps.length} tone="primary" />
              <ol className="mt-3 flex flex-col gap-1.5">
                {o.steps.map((st, i) => (
                  <li key={st.key} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={st.done}
                      onCheckedChange={(v) => m.update(o.id, { steps: o.steps.map((x, j) => (j === i ? { ...x, done: !!v, doneAt: v ? TODAY : undefined } : x)) }, false)}
                    />
                    <span className={st.done ? 'text-muted-foreground line-through' : ''}>{i + 1}. {st.label}</span>
                    {st.doneAt && <span className="ml-auto text-xs text-muted-foreground">{formatDate(st.doneAt, 'd MMM')}</span>}
                  </li>
                ))}
              </ol>
            </Section>
          ))}
      </div>
    </>
  )
}
