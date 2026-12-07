import { createFileRoute } from '@tanstack/react-router'
import { Mail, RotateCcw, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CrudTable } from '@/components/common/crud'
import { PageHeader, Person, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList, useMutations } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { db } from '@/lib/mock/db'
import { useNames } from '@/lib/lookups'
import { hasRole, useWorkspace } from '@/lib/session'
import { WORKSPACE_ROLES, type WorkspaceRole } from '@/lib/types'
import { FEATURES, isAdminLocked, useWorkspaceConfig, type Feature } from '@/lib/workspace-config'

export const Route = createFileRoute('/app/settings/users')({ component: Users })

function Users() {
  const names = useNames()
  const session = useWorkspace()
  const users = useList('workspaceUsers').data
  const m = useMutations('workspaceUsers')
  const tenant = db.listAll('tenants').find((t) => t.id === session.tenantId)
  const plan = db.listAll('plans').find((p) => p.id === tenant?.planId)
  const active = users.filter((u) => u.status !== 'Disabled').length
  const cfg = useWorkspaceConfig()
  const settingsM = useMutations('workspaceSettings')
  const canEditRoles = hasRole(session, 'Workspace Admin', 'Director') && !!cfg.settings
  const setAccess = (f: Feature, role: WorkspaceRole, on: boolean) => {
    if (!cfg.settings) return
    const cur = cfg.rolesFor(f)
    const next = WORKSPACE_ROLES.filter((r) => (r === role ? on : cur.includes(r)))
    settingsM.update(cfg.settings.id, { roleAccess: { ...cfg.roleAccess, [f.to]: next } }, `${f.label}: ${role} ${on ? 'granted' : 'removed'}`)
  }
  return (
    <>
      <PageHeader title="Users & Roles" description="Business users of this workspace and their roles. User count is limited by the subscription plan." />
      <StatGrid cols={3}>
        <StatCard label="Active users" value={`${active} / ${plan?.userLimit || '∞'}`} progress={plan?.userLimit ? (active / plan.userLimit) * 100 : 0} hint={`${plan?.name ?? ''} plan limit`} />
        <StatCard label="Invited (pending)" value={users.filter((u) => u.status === 'Invited').length} />
        <StatCard label="Roles" value={WORKSPACE_ROLES.length} />
      </StatGrid>
      <Tabs defaultValue="users" className="mt-6">
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="roles">Roles & permissions</TabsTrigger>
        </TabsList>
        <TabsContent value="users" className="mt-4">
          <CrudTable
            collection="workspaceUsers"
            entityName="User"
            filters={[{ id: 'status', label: 'Status' }]}
            defaults={{ status: 'Invited', roles: ['Employee'], lastActive: '' }}
            rowActions={[
              { label: 'Resend invitation', icon: <Mail />, onClick: () => undefined, hidden: (u) => u.status !== 'Invited' },
              { label: 'Disable user', icon: <UserX />, onClick: (u) => m.update(u.id, { status: 'Disabled' }, 'User disabled'), hidden: (u) => u.status === 'Disabled' },
            ]}
            columns={[
              { id: 'name', header: 'User', accessorFn: (r) => r.name, cell: ({ row }) => <Person name={row.original.name} sub={row.original.email} /> },
              { id: 'employee', header: 'Linked employee', accessorFn: (r) => names.employee(r.employeeId) },
              { id: 'roles', header: 'Roles', accessorFn: (r) => r.roles.join(', '), cell: ({ row }) => <div className="flex flex-wrap gap-1">{row.original.roles.map((x) => <StatusBadge key={x} status={x} tone="primary" />)}</div> },
              { id: 'last', header: 'Last active', accessorFn: (r) => r.lastActive, cell: ({ getValue }) => (getValue() ? formatDate(getValue()) : '—') },
              { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
            ]}
            fields={[
              { name: 'name', label: 'Full name', required: true },
              { name: 'email', label: 'Email', type: 'email', required: true },
              { name: 'employeeId', label: 'Linked employee', type: 'select', options: names.options.employees },
              { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Invited', 'Disabled'] },
              { name: 'roles', label: 'Roles', type: 'multiselect', options: WORKSPACE_ROLES, required: true },
            ]}
          />
        </TabsContent>
        <TabsContent value="roles" className="mt-4">
          <Section
            title="Menu access by role"
            description={
              canEditRoles
                ? 'Tick which roles can open each menu. Changes apply immediately to this workspace only. Data-level rules (e.g. employees see only their own evaluations) are still enforced per page.'
                : 'Which roles can open each menu. Only the Workspace Admin or Director can change this.'
            }
            actions={
              canEditRoles &&
              cfg.customised.roles && (
                <Button size="sm" variant="outline" onClick={() => cfg.settings && settingsM.update(cfg.settings.id, { roleAccess: undefined }, 'Role access reset to default')}>
                  <RotateCcw /> Reset to default
                </Button>
              )
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b">
                    <th className="py-2 text-left font-medium">Menu</th>
                    {WORKSPACE_ROLES.map((r) => (
                      <th key={r} className="px-1 py-2 font-medium">
                        {r}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {FEATURES.filter((f) => cfg.isOn(f)).map((f) => {
                    const roles = cfg.rolesFor(f)
                    return (
                      <tr key={f.to} className="border-b last:border-0">
                        <td className="py-1.5">
                          <span className="text-muted-foreground">{f.group} · </span>
                          {f.label}
                          {cfg.roleAccess[f.to] && <span className="ml-1.5 rounded bg-primary/10 px-1 text-[10px] text-primary">custom</span>}
                        </td>
                        {WORKSPACE_ROLES.map((r) => (
                          <td key={r} className="text-center">
                            <Checkbox
                              checked={roles.includes(r)}
                              disabled={!canEditRoles || isAdminLocked(f.to, r)}
                              onCheckedChange={(v) => setAccess(f, r, !!v)}
                              aria-label={`${r} can open ${f.label}`}
                            />
                          </td>
                        ))}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Only menus switched on in Modules & Customization are listed.</p>
          </Section>
        </TabsContent>
      </Tabs>
    </>
  )
}
