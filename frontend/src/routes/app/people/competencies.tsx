import { createFileRoute, Link } from '@tanstack/react-router'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CrudTable } from '@/components/common/crud'
import { PageHeader, Section } from '@/components/common/page'
import { useList, useMutations } from '@/lib/api'
import { cn } from '@/lib/utils'
import { TODAY } from '@/lib/format'

export const Route = createFileRoute('/app/people/competencies')({ component: Competencies })

function Competencies() {
  const competencies = useList('competencies').data
  const employees = useList('employees').data
  const ecs = useList('employeeCompetencies').data
  const ecM = useMutations('employeeCompetencies')
  const used = competencies.filter((c) => ecs.some((e) => e.competencyId === c.id))

  const cycle = (employeeId: string, competencyId: string) => {
    const ex = ecs.find((x) => x.employeeId === employeeId && x.competencyId === competencyId)
    if (ex) ecM.update(ex.id, { level: ex.level >= 5 ? 1 : ex.level + 1, assessedAt: TODAY }, false)
    else ecM.create({ employeeId, competencyId, level: 1, target: 3, assessedAt: TODAY } as never, 'Competency assessed')
  }

  return (
    <>
      <PageHeader title="Competency Management" description="Competency library and the skills matrix of employees vs. required level. Click a cell to update the assessed level." />
      <Tabs defaultValue="matrix">
        <TabsList>
          <TabsTrigger value="matrix">Competency matrix</TabsTrigger>
          <TabsTrigger value="library">Competency library</TabsTrigger>
        </TabsList>
        <TabsContent value="matrix" className="mt-4">
          <Section
            title="Skills matrix"
            description="Level 1–5. Amber = below target (development gap)."
            actions={
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><span className="size-3 rounded bg-success/25" /> meets target</span>
                <span className="inline-flex items-center gap-1"><span className="size-3 rounded bg-warning/30" /> gap</span>
              </div>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-1 text-xs">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-card text-left font-medium text-muted-foreground">Employee</th>
                    {used.map((c) => (
                      <th key={c.id} className="h-28 min-w-10 align-bottom font-medium text-muted-foreground">
                        <span className="inline-block origin-bottom-left translate-x-4 -rotate-45 whitespace-nowrap">{c.name}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {employees.map((e) => (
                    <tr key={e.id}>
                      <td className="sticky left-0 z-10 bg-card pr-3 whitespace-nowrap">
                        <Link to="/app/people/employees/$employeeId" params={{ employeeId: e.id }} className="hover:underline">{e.name}</Link>
                      </td>
                      {used.map((c) => {
                        const x = ecs.find((r) => r.employeeId === e.id && r.competencyId === c.id)
                        return (
                          <td key={c.id} className="p-0">
                            <button
                              type="button"
                              onClick={() => cycle(e.id, c.id)}
                              className={cn(
                                'h-8 w-full min-w-10 rounded font-semibold tabular-nums transition-colors',
                                !x && 'bg-muted/40 text-muted-foreground/40 hover:bg-muted',
                                x && x.level >= x.target && 'bg-success/20 text-success hover:bg-success/30',
                                x && x.level < x.target && 'bg-warning/25 text-[color-mix(in_oklch,var(--warning),black_30%)] dark:text-warning hover:bg-warning/35',
                              )}
                              title={x ? `Level ${x.level} / target ${x.target}` : 'Not assessed'}
                            >
                              {x ? x.level : '·'}
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </TabsContent>
        <TabsContent value="library" className="mt-4">
          <CrudTable
            collection="competencies"
            entityName="Competency"
            filters={[{ id: 'category', label: 'Category' }]}
            defaults={{ category: 'Technical' }}
            columns={[
              { id: 'name', header: 'Competency', accessorFn: (r) => r.name, cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
              { id: 'category', header: 'Category', accessorFn: (r) => r.category },
              { id: 'description', header: 'Description', accessorKey: 'description' },
              { id: 'holders', header: 'Assessed employees', accessorFn: (r) => ecs.filter((e) => e.competencyId === r.id).length },
              { id: 'gap', header: 'With gap', accessorFn: (r) => ecs.filter((e) => e.competencyId === r.id && e.level < e.target).length },
            ]}
            fields={[
              { name: 'name', label: 'Name', required: true },
              { name: 'category', label: 'Category', type: 'select', options: ['Technical', 'Managerial', 'Behavioral'] },
              { name: 'description', label: 'Description', type: 'textarea' },
            ]}
          />
        </TabsContent>
      </Tabs>
    </>
  )
}
