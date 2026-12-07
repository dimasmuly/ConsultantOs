import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CrudTable } from '@/components/common/crud'
import { right } from '@/components/common/data-table'
import { PageHeader, Section } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList, useMutations } from '@/lib/api'
import { allocateOverhead } from '@/lib/calc'
import { formatIDR, formatMonth, formatNumber } from '@/lib/format'
import { useFinanceCtx, useNames } from '@/lib/lookups'
import type { OverheadPool } from '@/lib/types'

export const Route = createFileRoute('/app/finance/overhead')({ component: Overhead })

const METHODS: OverheadPool['method'][] = ['Working Hours', 'Headcount', 'Project Value', 'Direct Cost', 'Fixed', 'Manual']

function Overhead() {
  const ctx = useFinanceCtx()
  const names = useNames()
  const pools = useList('overheadPools').data.slice().sort((a, b) => b.period.localeCompare(a.period))
  const m = useMutations('overheadPools')
  const [poolId, setPoolId] = useState<string>()
  const pool = pools.find((p) => p.id === poolId) ?? pools[0]
  const alloc = pool ? allocateOverhead(pool, ctx) : []

  return (
    <>
      <PageHeader title="Overhead Allocation" description="Allocate shared company overhead to projects by working hours, headcount, project value, direct cost, fixed or manual allocation. The final method is decided by Finance." />
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <CrudTable
            collection="overheadPools"
            entityName="Overhead pool"
            onRowClick={(r) => setPoolId(r.id)}
            defaults={{ status: 'Draft', method: 'Working Hours' }}
            beforeSave={(v) => ({ ...v, amount: Number(v.amount) }) as never}
            columns={[
              { id: 'period', header: 'Period', accessorFn: (r) => formatMonth(r.period) },
              { id: 'amount', header: 'Amount', accessorFn: (r) => r.amount, ...right, cell: ({ getValue }) => formatIDR(getValue()) },
              { id: 'method', header: 'Method', accessorFn: (r) => r.method },
              { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
            ]}
            fields={[
              { name: 'period', label: 'Period (yyyy-MM)', required: true },
              { name: 'name', label: 'Description', required: true },
              { name: 'amount', label: 'Overhead amount', type: 'money', required: true },
              { name: 'method', label: 'Allocation method', type: 'select', options: METHODS },
            ]}
            searchPlaceholder="Search pools…"
          />
        </div>
        {pool && (
          <Section
            className="lg:col-span-3"
            title={`${formatMonth(pool.period)} · ${formatIDR(pool.amount)}`}
            description={pool.name}
            actions={
              <>
                <Select value={pool.method} onValueChange={(v) => m.update(pool.id, { method: v as OverheadPool['method'] }, 'Method updated')} disabled={pool.status === 'Allocated'}>
                  <SelectTrigger size="sm" className="w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>{METHODS.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
                </Select>
                {pool.status === 'Draft' && <Button size="sm" onClick={() => m.update(pool.id, { status: 'Allocated' }, 'Overhead allocated to projects')}><CheckCircle2 /> Post allocation</Button>}
              </>
            }
          >
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Project</TableHead>
                    <TableHead className="text-right">Basis ({pool.method})</TableHead>
                    <TableHead className="text-right">Share</TableHead>
                    <TableHead className="text-right">Allocated</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alloc.map((a) => (
                    <TableRow key={a.projectId}>
                      <TableCell>{names.project(a.projectId)}</TableCell>
                      <TableCell className="text-right tabular-nums">{pool.method === 'Project Value' || pool.method === 'Direct Cost' ? formatIDR(a.basis) : formatNumber(a.basis, 1)}</TableCell>
                      <TableCell className="text-right tabular-nums">{((a.amount / pool.amount) * 100).toFixed(1)}%</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{formatIDR(a.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{pool.status === 'Allocated' ? 'Posted — included in project contribution.' : 'Preview — not yet included in project contribution.'}</p>
          </Section>
        )}
      </div>
    </>
  )
}
