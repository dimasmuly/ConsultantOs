import { createFileRoute } from '@tanstack/react-router'
import { PageHeader, Section } from '@/components/common/page'
import { RisksTable } from '@/features/project-modules'
import { useList } from '@/lib/api'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/app/projects/risks')({ component: Risks })

function Risks() {
  const risks = useList('risksIssues').data.filter((r) => r.status !== 'Closed')
  return (
    <>
      <PageHeader title="Risk & Issue Management" description="Description, category, impact, risk level, mitigation, PIC, target resolution and status for every risk and issue." />
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <Section title="Risk matrix" description="Open items by impact × likelihood">
          <div className="grid grid-cols-[auto_repeat(5,1fr)] gap-1 text-xs">
            {[5, 4, 3, 2, 1].map((impact) => (
              <div key={impact} className="contents">
                <div className="flex items-center pr-1 text-muted-foreground">{impact}</div>
                {[1, 2, 3, 4, 5].map((lk) => {
                  const n = risks.filter((r) => r.impact === impact && r.likelihood === lk).length
                  const s = impact * lk
                  return (
                    <div key={lk} className={cn('flex aspect-square items-center justify-center rounded font-semibold', s >= 15 ? 'bg-destructive/25 text-destructive' : s >= 9 ? 'bg-warning/30' : s >= 5 ? 'bg-warning/12' : 'bg-success/15')}>
                      {n || ''}
                    </div>
                  )
                })}
              </div>
            ))}
            <div />
            {[1, 2, 3, 4, 5].map((l) => (
              <div key={l} className="text-center text-muted-foreground">{l}</div>
            ))}
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">Likelihood → · Impact ↑</p>
        </Section>
        <div className="min-w-0">
          <RisksTable />
        </div>
      </div>
    </>
  )
}
