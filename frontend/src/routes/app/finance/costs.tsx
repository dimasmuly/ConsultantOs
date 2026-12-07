import { createFileRoute } from '@tanstack/react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CrudTable } from '@/components/common/crud'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { PageHeader, Section } from '@/components/common/page'
import { CHART_COLORS, ChartTooltip, Legend, axisProps, gridProps, moneyTick } from '@/components/common/charts'
import { useList } from '@/lib/api'
import { activeBudget, projectFinancials, type ProjectFinancials } from '@/lib/calc'
import { useWorkspaceConfig } from '@/lib/workspace-config'
import { formatIDRCompact } from '@/lib/format'
import { useFinanceCtx } from '@/lib/lookups'

export const Route = createFileRoute('/app/finance/costs')({ component: CostManagement })

function CostManagement() {
  const ctx = useFinanceCtx()
  const categories = useList('costCategories').data
  const withLabor = useWorkspaceConfig().has('/app/projects/timesheets')
  // every project that has a contract, an approved budget or recorded expenses
  const fins = ctx.projects.filter((p) => !!p.contractId || !!activeBudget(p.id, ctx.budgets) || ctx.expenses.some((e) => e.projectId === p.id)).map((p) => projectFinancials(p, ctx))
  const chart = fins.map((f) => {
    const row: Record<string, string | number> = { name: f.project.code.replace(/^PRJ-/, '') }
    for (const c of categories) row[c.name] = Math.round(f.costByCategory[c.id] ?? 0)
    return row
  })
  const cols: Columns<ProjectFinancials> = [
    { id: 'p', header: 'Project', accessorFn: (r) => r.project.code, cell: ({ row }) => <div className="max-w-56 truncate font-medium">{row.original.project.name}</div> },
    ...categories.map((c) => ({ id: c.id, header: c.name, accessorFn: (r: ProjectFinancials) => r.costByCategory[c.id] ?? 0, ...right, cell: ({ getValue }: { getValue: () => number }) => (getValue() ? formatIDRCompact(getValue()) : '—') })),
    { id: 'total', header: 'Total direct cost', accessorFn: (r) => r.directCost, ...right, cell: ({ getValue }) => <span className="font-semibold">{formatIDRCompact(getValue())}</span> },
  ]
  return (
    <>
      <PageHeader
        title="Cost Management"
        description={
          withLabor
            ? 'Direct project costs by category (labor from approved timesheets + approved/paid expenses) and the cost category master.'
            : 'Direct project costs by category (approved/paid project expenses) and the cost category master.'
        }
      />
      <Tabs defaultValue="breakdown">
        <TabsList>
          <TabsTrigger value="breakdown">Cost breakdown</TabsTrigger>
          <TabsTrigger value="categories">Cost categories</TabsTrigger>
        </TabsList>
        <TabsContent value="breakdown" className="mt-4 flex flex-col gap-4">
          <Section title="Direct cost by project and category">
            <Legend items={categories.map((c, i) => ({ label: c.name, color: CHART_COLORS[i % CHART_COLORS.length] }))} />
            <div className="mt-3 h-72">
              <ResponsiveContainer>
                <BarChart data={chart}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="name" {...axisProps} />
                  <YAxis {...axisProps} tickFormatter={moneyTick} width={56} />
                  <Tooltip content={<ChartTooltip format={formatIDRCompact} />} />
                  {categories.map((c, i) => (
                    <Bar key={c.id} dataKey={c.name} stackId="a" fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>
          <DataTable data={fins} columns={cols} hideSearch />
        </TabsContent>
        <TabsContent value="categories" className="mt-4">
          <CrudTable
            collection="costCategories"
            entityName="Cost category"
            columns={[
              { id: 'code', header: 'Code', accessorKey: 'code', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> },
              { id: 'name', header: 'Category', accessorKey: 'name', cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> },
              { id: 'description', header: 'Description', accessorKey: 'description' },
            ]}
            fields={[
              { name: 'code', label: 'Code', required: true },
              { name: 'name', label: 'Name', required: true },
              { name: 'description', label: 'Description', type: 'textarea' },
            ]}
          />
        </TabsContent>
      </Tabs>
    </>
  )
}
