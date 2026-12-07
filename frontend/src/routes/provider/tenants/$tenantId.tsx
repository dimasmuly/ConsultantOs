import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Lock, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ConfirmDialog } from '@/components/common/form-dialog'
import { provisionWorkspace } from '@/features/workspace-provisioning'
import { FEATURES, resolveConfig } from '@/lib/workspace-config'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Switch } from '@/components/ui/switch'
import { DetailList, EmptyState, PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useSaas } from '@/features/saas'
import { useInvalidate, useList, useMutations } from '@/lib/api'
import { db } from '@/lib/mock/db'
import { formatDate } from '@/lib/format'

export const Route = createFileRoute('/provider/tenants/$tenantId')({ component: TenantDetail })

function TenantDetail() {
  const { tenantId } = Route.useParams()
  const s = useSaas()
  const m = useMutations('tenants')
  const invalidate = useInvalidate()
  const templates = useList('industryTemplates').data.filter((x) => x.active)
  const [pick, setPick] = useState<string>()
  const [confirming, setConfirming] = useState(false)
  const t = s.tenants.find((x) => x.id === tenantId)
  if (!t) return <EmptyState title="Tenant not found" />
  const plan = s.plans.find((p) => p.id === t.planId)
  const sub = s.subs.find((x) => x.tenantId === t.id)
  // aggregated counts only (provider must not read detailed customer business data)
  const counts = {
    employees: db.listAll('employees').filter((e) => e.tenantId === t.id).length,
    projects: db.listAll('projects').filter((e) => e.tenantId === t.id).length,
    users: db.listAll('workspaceUsers').filter((e) => e.tenantId === t.id).length,
  }
  const cfg = resolveConfig(t.id)
  const configured = !!cfg.settings
  const chosen = pick ?? (configured ? cfg.template?.id : undefined)
  const menusOn = FEATURES.filter((f) => cfg.isOn(f)).length
  const toggle = (id: string, on: boolean) => m.update(t.id, { enabledModuleIds: on ? [...t.enabledModuleIds, id] : t.enabledModuleIds.filter((x) => x !== id) }, on ? 'Module enabled' : 'Module disabled')
  return (
    <>
      <PageHeader back={{ to: '/provider/tenants', label: 'Tenants' }} title={t.name} description={`${t.slug}.consultingos.id · ${t.dataRegion}`} meta={<StatusBadge status={t.status} />} />
      <StatGrid cols={4}>
        <StatCard label="Plan" value={plan?.name} hint={sub ? `Subscription ${sub.status}` : undefined} />
        <StatCard label="Active users" value={`${t.activeUsers} / ${plan?.userLimit}`} progress={plan?.userLimit ? (t.activeUsers / plan.userLimit) * 100 : 0} />
        <StatCard label="Enabled modules" value={`${t.enabledModuleIds.length} / ${s.modules.length}`} />
        <StatCard label="Activated" value={formatDate(t.activatedAt)} />
      </StatGrid>
      <Alert className="mt-4">
        <Lock />
        <AlertTitle>Tenant data isolation</AlertTitle>
        <AlertDescription>The provider console only shows configuration and usage aggregates for this tenant. Detailed business data (employees, projects, finances) is visible only inside the customer's own workspace.</AlertDescription>
      </Alert>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="Tenant information">
          <DetailList cols={1} items={[['Customer', <Link to="/provider/customers/$customerId" params={{ customerId: t.customerId }} className="text-primary hover:underline">{s.customerName(t.customerId)}</Link>], ['Workspace administrator', `${t.adminName} (${t.adminEmail})`], ['Organization records', `${counts.employees} employees · ${counts.projects} projects · ${counts.users} user accounts`], ['Deactivation policy', 'Read-only 30 days, data retained 90 days after contract end']]} />
        </Section>
        <Section title="Enabled modules" description="Plan defaults; Enterprise tenants may get overrides" className="lg:col-span-2">
          <div className="grid gap-2 sm:grid-cols-2">
            {s.modules.map((mod) => {
              const on = t.enabledModuleIds.includes(mod.id)
              const inPlan = plan?.moduleIds.includes(mod.id)
              return (
                <label key={mod.id} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm">
                  <span>
                    <span className="block">{mod.name}</span>
                    <span className="text-xs text-muted-foreground">{mod.domain}{!inPlan && on ? ' · override' : ''}</span>
                  </span>
                  <Switch checked={on} onCheckedChange={(v) => toggle(mod.id, v)} />
                </label>
              )
            })}
          </div>
        </Section>
      </div>
      <Section
        className="mt-4"
        title="Workspace configuration"
        description="Industry template the workspace starts from. The customer's Workspace Admin fine-tunes menus, terminology and role access in their own Modules & Customization page."
      >
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="flex flex-col gap-2">
            <Select value={chosen} onValueChange={setPick}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select an industry template" />
              </SelectTrigger>
              <SelectContent>
                {templates.map((x) => (
                  <SelectItem key={x.id} value={x.id}>
                    {x.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={() => setConfirming(true)} disabled={!chosen}>
              <Sparkles /> {configured ? 'Apply template' : 'Provision workspace'}
            </Button>
            <p className="text-xs text-muted-foreground">
              Need a new industry? <Link to="/provider/templates" className="text-primary hover:underline">Create a template</Link> — no code changes.
            </p>
          </div>
          <DetailList
            cols={2}
            items={
              configured
                ? [
                    ['Template', `${cfg.templateName}${cfg.customised.menus || cfg.customised.terminology ? ' (customised by workspace)' : ''}`],
                    ['Menus switched on', `${menusOn} / ${FEATURES.length}`],
                    ['Project lifecycle', cfg.lifecycle.join(' → ')],
                    ['Role access', cfg.customised.roles ? 'Customised by workspace' : 'Default'],
                  ]
                : [['Status', 'Not provisioned yet — choose a template to configure the workspace and create the first Workspace Admin account.']]
            }
          />
        </div>
      </Section>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={configured ? 'Apply industry template?' : 'Provision workspace?'}
        description={
          configured
            ? "Resets the workspace's menus and terminology to the template and adds missing cost categories and departments. The customer's business data is not touched."
            : `Configures the workspace from the template and creates the first Workspace Admin account for ${t.adminName} (${t.adminEmail}).`
        }
        confirmLabel={configured ? 'Apply template' : 'Provision'}
        onConfirm={() => {
          if (!chosen) return
          provisionWorkspace(t.id, chosen, 'SaaS Provider')
          setPick(undefined)
          invalidate()
        }}
      />
    </>
  )
}
