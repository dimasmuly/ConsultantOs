import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { FormDialog } from '@/components/common/form-dialog'
import { Meter, PageHeader, Person } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList, useMutations } from '@/lib/api'
import { useNames } from '@/lib/lookups'
import type { Objective } from '@/lib/types'

export const Route = createFileRoute('/app/people/okr')({ component: Okr })

const progressOf = (o: Objective) =>
  o.keyResults.length
    ? o.keyResults.reduce((a, k) => {
        const lowerBetter = k.unit === 'days' || (k.unit === 'Rp jt' && k.title.toLowerCase().includes('<'))
        const p = lowerBetter ? Math.min(1, k.target / Math.max(k.current, 0.01)) : Math.min(1, k.current / k.target)
        return a + p
      }, 0) / o.keyResults.length * 100
    : 0

function Okr() {
  const names = useNames()
  const objectives = useList('objectives').data
  const m = useMutations('objectives')
  const [open, setOpen] = useState(false)
  const levels: Objective['level'][] = ['Company', 'Department', 'Individual']

  return (
    <>
      <PageHeader
        title="OKR Management"
        description="Objectives and key results aligned from company to department to individual."
        actions={<Button onClick={() => setOpen(true)}><Plus /> New objective</Button>}
      />
      <div className="flex flex-col gap-6">
        {levels.map((lvl) => (
          <div key={lvl}>
            <h2 className="mb-2 text-sm font-semibold text-muted-foreground">{lvl} objectives</h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {objectives
                .filter((o) => o.level === lvl)
                .map((o) => (
                  <Card key={o.id} size="sm">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-sm">{o.title}</CardTitle>
                        <StatusBadge status={o.status} />
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <Person name={names.employee(o.ownerId)} />
                        <span>{o.period}</span>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3">
                      <Meter value={progressOf(o)} tone="primary" />
                      <ul className="flex flex-col gap-2">
                        {o.keyResults.map((k, i) => (
                          <li key={i} className="rounded-md border p-2 text-xs">
                            <div className="font-medium">{k.title}</div>
                            <div className="mt-1.5 flex items-center gap-2 text-muted-foreground">
                              <Input
                                type="number"
                                defaultValue={k.current}
                                className="h-7 w-24"
                                aria-label="Current value"
                                onBlur={(e) => {
                                  const keyResults = o.keyResults.map((x, j) => (j === i ? { ...x, current: Number(e.target.value) } : x))
                                  m.update(o.id, { keyResults }, 'Key result updated')
                                }}
                              />
                              <span>/ {k.target} {k.unit}</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                ))}
            </div>
          </div>
        ))}
      </div>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="New objective"
        fields={[
          { name: 'title', label: 'Objective', required: true, full: true },
          { name: 'level', label: 'Level', type: 'select', options: levels, required: true },
          { name: 'ownerId', label: 'Owner', type: 'select', options: names.options.employees, required: true },
          { name: 'period', label: 'Period', placeholder: 'e.g. Q1 2027', required: true },
          { name: 'status', label: 'Status', type: 'select', options: ['On Track', 'At Risk', 'Off Track', 'Done'] },
          { name: 'krs', label: 'Key results (one per line: title | target | unit)', type: 'lines', full: true },
        ]}
        initial={{ level: 'Department', status: 'On Track' }}
        onSubmit={(v) => {
          const keyResults = ((v.krs as string[]) ?? []).map((line) => {
            const [title, target, unit] = line.split('|').map((s) => s.trim())
            return { title, target: Number(target) || 100, current: 0, unit: unit || '%' }
          })
          return m.create({ title: v.title, level: v.level, ownerId: v.ownerId, period: v.period, status: v.status, keyResults } as never, 'Objective created').then(() => undefined)
        }}
      />
    </>
  )
}
