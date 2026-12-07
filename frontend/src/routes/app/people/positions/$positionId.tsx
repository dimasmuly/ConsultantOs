import { createFileRoute, Link } from '@tanstack/react-router'
import { DetailList, EmptyState, PageHeader, Person, Section } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList, useRecord } from '@/lib/api'
import { formatIDRCompact, formatNumber, sum } from '@/lib/format'
import { useNames } from '@/lib/lookups'

export const Route = createFileRoute('/app/people/positions/$positionId')({ component: JobDescription })

function JobDescription() {
  const { positionId } = Route.useParams()
  const { data: p } = useRecord('positions', positionId)
  const names = useNames()
  const employees = useList('employees').data
  const pks = useList('positionKpis').data.filter((k) => k.positionId === positionId)
  const kpis = useList('kpiDefinitions').data
  const allPositions = useList('positions').data
  if (!p) return <EmptyState title="Position not found" />
  const holders = employees.filter((e) => e.positionId === p.id)
  const subordinates = allPositions.filter((x) => x.reportsToId === p.id)

  return (
    <>
      <PageHeader back={{ to: '/app/people/positions', label: 'Positions' }} title={p.title} description={p.purpose} meta={<StatusBadge status={p.level} tone="primary" />} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="Job description" className="lg:col-span-2">
          <DetailList
            items={[
              ['Position title', p.title],
              ['Department', names.department(p.departmentId)],
              ['Direct superior', names.position(p.reportsToId)],
              ['Subordinate positions', subordinates.map((s) => s.title).join(', ') || '—'],
              ['Working relationships', p.relations],
            ]}
          />
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div>
              <h4 className="mb-2 text-xs font-semibold text-muted-foreground uppercase">Responsibilities</h4>
              <ul className="list-disc space-y-1 pl-5 text-sm">{p.responsibilities.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold text-muted-foreground uppercase">Authority</h4>
              {p.authorities.length ? <ul className="list-disc space-y-1 pl-5 text-sm">{p.authorities.map((r) => <li key={r}>{r}</li>)}</ul> : <p className="text-sm text-muted-foreground">No specific approval authority.</p>}
            </div>
          </div>
          <h4 className="mt-5 mb-2 text-xs font-semibold text-muted-foreground uppercase">Required competencies</h4>
          <div className="flex flex-wrap gap-1.5">{p.competencyIds.map((c) => <StatusBadge key={c} status={names.competency(c)} tone="info" />)}</div>
        </Section>
        <div className="flex flex-col gap-4">
          <Section title="KPIs for this position" description={`Total weight ${sum(pks, (k) => k.weight)}%`} actions={<Link to="/app/people/kpi" className="text-xs text-primary hover:underline">Manage</Link>}>
            <ul className="divide-y text-sm">
              {pks.map((k) => {
                const def = kpis.find((d) => d.id === k.kpiId)
                return (
                  <li key={k.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="block truncate">{def?.name}</span>
                      <span className="text-xs text-muted-foreground">Target {def?.unit === 'IDR' ? formatIDRCompact(k.target) : `${formatNumber(k.target, 1)} ${def?.unit === '%' ? '%' : (def?.unit ?? '')}`}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{k.weight}%</span>
                  </li>
                )
              })}
            </ul>
          </Section>
          <Section title={`Holders (${holders.length})`}>
            <ul className="flex flex-col gap-2">
              {holders.map((h) => (
                <li key={h.id}>
                  <Link to="/app/people/employees/$employeeId" params={{ employeeId: h.id }} className="hover:underline">
                    <Person name={h.name} sub={names.department(h.departmentId)} />
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </>
  )
}
