import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { Meter, PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useSaas } from '@/features/saas'
import { formatDate } from '@/lib/format'
import type { Tenant } from '@/lib/types'

export const Route = createFileRoute('/provider/tenants/')({ component: Tenants })

function Tenants() {
  const s = useSaas()
  const navigate = useNavigate()
  const limit = (t: Tenant) => s.plans.find((p) => p.id === t.planId)?.userLimit || 1
  const cols: Columns<Tenant> = [
    { id: 'name', header: 'Tenant', accessorFn: (r) => r.name, cell: ({ row }) => <div><div className="font-medium">{row.original.name}</div><div className="font-mono text-xs text-muted-foreground">{row.original.slug}.consultingos.id</div></div> },
    { id: 'admin', header: 'Workspace administrator', accessorFn: (r) => r.adminName, cell: ({ row }) => <div className="text-xs"><div>{row.original.adminName}</div><div className="text-muted-foreground">{row.original.adminEmail}</div></div> },
    { id: 'plan', header: 'Plan', accessorFn: (r) => s.planName(r.planId) },
    { id: 'users', header: 'Active users', accessorFn: (r) => r.activeUsers / limit(r), cell: ({ row }) => <div className="w-36"><div className="text-xs tabular-nums">{row.original.activeUsers} / {limit(row.original)}</div><Meter value={row.original.activeUsers} max={limit(row.original)} /></div> },
    { id: 'modules', header: 'Enabled modules', accessorFn: (r) => r.enabledModuleIds.length, ...right },
    { id: 'activated', header: 'Activated', accessorFn: (r) => r.activatedAt, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'region', header: 'Data region', accessorFn: (r) => r.dataRegion },
    { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
  ]
  return (
    <>
      <PageHeader title="Tenant Management" description="Every customer company gets its own isolated workspace (tenant). Data is never accessible to other customers; subscription status drives access rights." />
      <StatGrid cols={4}>
        <StatCard label="Tenants" value={s.tenants.length} />
        <StatCard label="Active" value={s.tenants.filter((t) => t.status === 'Active').length} tone="success" />
        <StatCard label="Suspended" value={s.tenants.filter((t) => t.status === 'Suspended').length} tone="warning" />
        <StatCard label="Deactivated" value={s.tenants.filter((t) => t.status === 'Deactivated').length} hint="Data retained per retention policy" />
      </StatGrid>
      <div className="mt-6">
        <DataTable data={s.tenants} columns={cols} filters={[{ id: 'plan', label: 'Plan' }, { id: 'status', label: 'Status' }]} onRowClick={(r) => navigate({ to: '/provider/tenants/$tenantId', params: { tenantId: r.id } })} />
      </div>
    </>
  )
}
