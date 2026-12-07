import { createFileRoute } from '@tanstack/react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { PageHeader, Person, Section, StatCard, StatGrid } from '@/components/common/page'
import { CHART_COLORS, ChartTooltip, axisProps, gridProps, moneyTick } from '@/components/common/charts'
import { useList, useMutations } from '@/lib/api'
import { formatIDR, formatIDRCompact, formatMonth, sum } from '@/lib/format'
import { useNames } from '@/lib/lookups'
import { hasRole, useSession } from '@/lib/session'
import type { Employee } from '@/lib/types'

export const Route = createFileRoute('/app/finance/labor')({ component: LaborCost })

function LaborCost() {
  const names = useNames()
  const { session } = useSession()
  const employees = useList('employees').data
  const allTs = useList('timesheets').data
  const timesheets = allTs.filter((t) => t.status === 'Approved' && t.projectId !== 'internal')
  const empM = useMutations('employees')
  const rate = (id: string) => employees.find((e) => e.id === id)?.hourlyCostRate ?? 0
  const cost = (t: { employeeId: string; hours: number }) => t.hours * rate(t.employeeId)
  const projectIds = [...new Set(timesheets.map((t) => t.projectId))]
  const byProject = projectIds.map((pid) => {
    const ts = timesheets.filter((t) => t.projectId === pid)
    return { pid, hours: sum(ts, (t) => t.hours), cost: sum(ts, cost), people: new Set(ts.map((t) => t.employeeId)).size }
  })
  const months = [...new Set(timesheets.map((t) => t.date.slice(0, 7)))].sort().filter((m) => m >= '2026-01')
  const monthly = months.map((m) => ({ month: formatMonth(m).slice(0, 3), cost: sum(timesheets.filter((t) => t.date.startsWith(m)), cost) }))
  type P = (typeof byProject)[number]
  const pcols: Columns<P> = [
    { id: 'p', header: 'Project', accessorFn: (r) => names.project(r.pid), cell: ({ row }) => <div><div className="font-medium">{names.project(row.original.pid)}</div><div className="text-xs text-muted-foreground">{names.projectCode(row.original.pid)}</div></div> },
    { id: 'people', header: 'People', accessorFn: (r) => r.people, ...right },
    { id: 'hours', header: 'Approved hours', accessorFn: (r) => r.hours, ...right, cell: ({ getValue }) => getValue().toLocaleString('id-ID') },
    { id: 'cost', header: 'Labor cost', accessorFn: (r) => r.cost, ...right, cell: ({ getValue }) => formatIDR(getValue()) },
    { id: 'avg', header: 'Blended rate', accessorFn: (r) => r.cost / r.hours, ...right, cell: ({ getValue }) => `${formatIDR(getValue())}/h` },
  ]
  const canEdit = hasRole(session, 'Finance')
  const ecols: Columns<Employee> = [
    { id: 'name', header: 'Employee', accessorFn: (r) => r.name, cell: ({ row }) => <Person name={row.original.name} sub={names.position(row.original.positionId)} /> },
    { id: 'hours', header: 'Approved hours (all time)', accessorFn: (r) => sum(timesheets.filter((t) => t.employeeId === r.id), (t) => t.hours), ...right },
    { id: 'cost', header: 'Labor cost charged', accessorFn: (r) => sum(timesheets.filter((t) => t.employeeId === r.id), cost), ...right, cell: ({ getValue }) => formatIDRCompact(getValue()) },
    {
      id: 'rate',
      header: 'Internal hourly cost rate',
      accessorFn: (r) => r.hourlyCostRate,
      ...right,
      cell: ({ row }) =>
        canEdit ? (
          <Input type="number" step={5000} defaultValue={row.original.hourlyCostRate} className="ml-auto h-8 w-32 text-right" onBlur={(e) => Number(e.target.value) !== row.original.hourlyCostRate && empM.update(row.original.id, { hourlyCostRate: Number(e.target.value) }, 'Cost rate updated')} />
        ) : (
          formatIDR(row.original.hourlyCostRate)
        ),
    },
  ]
  return (
    <>
      <PageHeader title="Labor Cost Management" description="Labor Cost = Approved Working Hours × Internal Hourly Cost Rate. Rates are set by Finance and are not the employee's net salary." />
      <StatGrid cols={4}>
        <StatCard label="Total labor cost" value={formatIDRCompact(sum(byProject, (p) => p.cost))} />
        <StatCard label="Approved billable hours" value={sum(byProject, (p) => p.hours).toLocaleString('id-ID')} />
        <StatCard label="Blended rate" value={formatIDRCompact(sum(byProject, (p) => p.cost) / Math.max(1, sum(byProject, (p) => p.hours)))} hint="per hour" />
        <StatCard label="Pending (not yet costed)" value={`${sum(allTs.filter((t) => t.status === 'Submitted'), (t) => t.hours)} h`} hint="Submitted, awaiting PM" />
      </StatGrid>
      <Section title="Monthly labor cost" className="mt-4">
        <div className="h-56">
          <ResponsiveContainer>
            <BarChart data={monthly}>
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="month" {...axisProps} />
              <YAxis {...axisProps} tickFormatter={moneyTick} width={52} />
              <Tooltip content={<ChartTooltip format={formatIDRCompact} />} />
              <Bar dataKey="cost" name="Labor cost" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>
      <Tabs defaultValue="project" className="mt-4">
        <TabsList>
          <TabsTrigger value="project">By project</TabsTrigger>
          <TabsTrigger value="rates">Cost rates by employee</TabsTrigger>
        </TabsList>
        <TabsContent value="project" className="mt-4"><DataTable data={byProject} columns={pcols} hideSearch /></TabsContent>
        <TabsContent value="rates" className="mt-4"><DataTable data={employees} columns={ecols} /></TabsContent>
      </Tabs>
    </>
  )
}
