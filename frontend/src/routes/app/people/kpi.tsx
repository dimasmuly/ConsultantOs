import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CrudTable } from '@/components/common/crud'
import { FormDialog } from '@/components/common/form-dialog'
import { PageHeader, Section } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList, useMutations } from '@/lib/api'
import { sum } from '@/lib/format'
import { useNames } from '@/lib/lookups'

export const Route = createFileRoute('/app/people/kpi')({ component: KpiManagement })

function KpiManagement() {
  const names = useNames()
  const positions = useList('positions').data
  const positionKpis = useList('positionKpis').data
  const kpis = useList('kpiDefinitions').data
  const pkM = useMutations('positionKpis')
  const [picked, setPositionId] = useState<string>()
  // default: 'pos-c' (consulting demo) or the first position that already has KPIs assigned
  const positionId =
    (picked && positions.some((p) => p.id === picked) ? picked : undefined) ??
    positions.find((p) => p.id === 'pos-c')?.id ??
    positions.find((p) => positionKpis.some((k) => k.positionId === p.id))?.id ??
    positions[0]?.id ??
    ''
  const [adding, setAdding] = useState(false)
  const rows = positionKpis.filter((k) => k.positionId === positionId)
  const totalWeight = sum(rows, (r) => r.weight)

  return (
    <>
      <PageHeader title="KPI Management" description="Define the KPI library and configure KPIs, weights and targets per position. Weights per position must total 100%." />
      <Tabs defaultValue="position">
        <TabsList>
          <TabsTrigger value="position">KPI per position</TabsTrigger>
          <TabsTrigger value="library">KPI library</TabsTrigger>
          <TabsTrigger value="scoring">Scoring formula</TabsTrigger>
        </TabsList>
        <TabsContent value="position" className="mt-4">
          <Section
            title="Position KPI configuration"
            description="Changes apply to the next evaluation period that HR opens."
            actions={
              <div className="flex items-center gap-2">
                <Select value={positionId} onValueChange={setPositionId}>
                  <SelectTrigger className="w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {positions.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button size="sm" onClick={() => setAdding(true)}>
                  <Plus /> Add KPI
                </Button>
              </div>
            }
          >
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>KPI</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead className="w-32 text-right">Weight (%)</TableHead>
                    <TableHead className="w-40 text-right">Target</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const k = kpis.find((x) => x.id === r.kpiId)
                    return (
                      <TableRow key={r.id}>
                        <TableCell>
                          <div className="font-medium">{k?.name}</div>
                          <div className="text-xs text-muted-foreground">{k?.description} · {k?.direction}</div>
                        </TableCell>
                        <TableCell><StatusBadge status={k?.category ?? ''} tone="info" /></TableCell>
                        <TableCell className="text-xs">{k?.source}</TableCell>
                        <TableCell className="text-right">
                          <Input type="number" className="ml-auto h-8 w-20 text-right" defaultValue={r.weight} onBlur={(e) => pkM.update(r.id, { weight: Number(e.target.value) }, false)} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Input type="number" className="h-8 w-28 text-right" defaultValue={r.target} onBlur={(e) => pkM.update(r.id, { target: Number(e.target.value) }, false)} />
                            <span className="w-8 text-left text-xs text-muted-foreground">{k?.unit}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon-sm" aria-label="Remove KPI" onClick={() => pkM.remove(r.id, 'KPI removed from position')}>
                            <Trash2 />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  <TableRow className="bg-muted/30 font-medium">
                    <TableCell colSpan={3}>Total weight</TableCell>
                    <TableCell className={`text-right tabular-nums ${totalWeight === 100 ? 'text-success' : 'text-destructive'}`}>{totalWeight}%</TableCell>
                    <TableCell colSpan={2} className="text-xs text-muted-foreground">{totalWeight === 100 ? 'Valid' : 'Must equal 100%'}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </Section>
        </TabsContent>
        <TabsContent value="library" className="mt-4">
          <CrudTable
            collection="kpiDefinitions"
            entityName="KPI"
            filters={[{ id: 'category', label: 'Category' }, { id: 'source', label: 'Source' }]}
            defaults={{ category: 'Project', unit: '%', direction: 'Higher is better', source: 'Manual' }}
            columns={[
              { id: 'name', header: 'KPI', accessorFn: (r) => r.name, cell: ({ row }) => <div><div className="font-medium">{row.original.name}</div><div className="text-xs text-muted-foreground">{row.original.description}</div></div> },
              { id: 'category', header: 'Category', accessorFn: (r) => r.category },
              { id: 'unit', header: 'Unit', accessorFn: (r) => r.unit },
              { id: 'direction', header: 'Direction', accessorFn: (r) => r.direction },
              { id: 'source', header: 'Source', accessorFn: (r) => r.source, cell: ({ getValue }) => <StatusBadge status={getValue()} tone={getValue() === 'Manual' ? 'neutral' : 'info'} /> },
              { id: 'used', header: 'Used by', accessorFn: (r) => positionKpis.filter((p) => p.kpiId === r.id).length, cell: ({ getValue }) => `${getValue()} positions` },
            ]}
            fields={[
              { name: 'name', label: 'KPI name', required: true },
              { name: 'category', label: 'Category', type: 'select', options: ['People', 'Project', 'Business', 'Behavioral'] },
              { name: 'unit', label: 'Unit', type: 'select', options: ['%', 'Score', 'Count', 'IDR', 'Days', 'Hours'] },
              { name: 'direction', label: 'Direction', type: 'select', options: ['Higher is better', 'Lower is better'] },
              { name: 'source', label: 'Data source', type: 'select', options: ['Manual', 'Timesheet', 'Project', 'Finance'], help: 'Automatic sources pull evidence from ConsultingOS modules' },
              { name: 'description', label: 'Definition / formula', type: 'textarea' },
            ]}
          />
        </TabsContent>
        <TabsContent value="scoring" className="mt-4">
          <Section title="Scoring formula (configurable)" description="Initial formula — final formula, appeal mechanism and link to compensation are open decisions (PRD §15).">
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              <li>Achievement ratio = actual ÷ target (or target ÷ actual for “lower is better”).</li>
              <li>Each KPI is scored 1–5 by the direct manager, with employee self-score and evidence as input.</li>
              <li>Final score = Σ(weight × manager score) ÷ 100.</li>
              <li>Project Manager feedback is attached as evidence for cross-project contribution.</li>
              <li>
                Rating bands: ≥ 4.5 Outstanding · ≥ 3.5 Exceeds · ≥ 2.5 Meets · ≥ 1.5 Needs Improvement · &lt; 1.5 Unsatisfactory.
              </li>
            </ol>
          </Section>
        </TabsContent>
      </Tabs>
      <FormDialog
        open={adding}
        onOpenChange={setAdding}
        title={`Add KPI to ${names.position(positionId)}`}
        fields={[
          { name: 'kpiId', label: 'KPI', type: 'select', options: kpis.filter((k) => !rows.some((r) => r.kpiId === k.id)).map((k) => ({ value: k.id, label: k.name })), required: true },
          { name: 'weight', label: 'Weight (%)', type: 'percent', min: 1, max: 100 },
          { name: 'target', label: 'Target', type: 'number' },
        ]}
        initial={{ weight: Math.max(0, 100 - totalWeight), target: 0 }}
        onSubmit={(v) => pkM.create({ ...v, positionId } as never, 'KPI added')}
      />
    </>
  )
}
