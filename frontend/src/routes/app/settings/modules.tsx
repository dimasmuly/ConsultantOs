import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Lock, Pencil, RotateCcw, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { ConfirmDialog, FormDialog } from '@/components/common/form-dialog'
import { PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { applyTemplate } from '@/features/workspace-provisioning'
import { useInvalidate, useList, useMutations } from '@/lib/api'
import { hasRole, useWorkspace } from '@/lib/session'
import { FEATURES, useWorkspaceConfig, type Feature } from '@/lib/workspace-config'

export const Route = createFileRoute('/app/settings/modules')({ component: ModulesCustomization })

function Chips({ items }: { items: string[] }) {
  if (!items.length) return <span className="text-xs text-muted-foreground">—</span>
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((x, i) => (
        <span key={`${x}-${i}`} className="rounded-md border bg-muted/40 px-2 py-0.5 text-xs">
          {x}
        </span>
      ))}
    </div>
  )
}

function ModulesCustomization() {
  const session = useWorkspace()
  const cfg = useWorkspaceConfig()
  const invalidate = useInvalidate()
  const templates = useList('industryTemplates').data.filter((t) => t.active)
  const saasModules = useList('saasModules').data
  const m = useMutations('workspaceSettings')
  const canEdit = hasRole(session, 'Workspace Admin', 'Director')
  const [pick, setPick] = useState<string>()
  const [confirming, setConfirming] = useState(false)
  const [editingTerms, setEditingTerms] = useState(false)
  const chosen = pick ?? cfg.template?.id

  const groups = [...new Set(FEATURES.map((f) => f.group))].map((g) => ({ label: g, items: FEATURES.filter((f) => f.group === g) }))
  const onCount = FEATURES.filter((f) => cfg.isOn(f)).length
  const moduleName = (id?: string) => saasModules.find((x) => x.id === id)?.name ?? ''

  const save = (patch: Parameters<typeof m.update>[1], msg: string) => {
    if (!cfg.settings) return
    m.update(cfg.settings.id, patch, msg)
  }
  const toggle = (f: Feature, on: boolean) => {
    const next = on ? cfg.disabledFeatures.filter((x) => x !== f.to) : [...cfg.disabledFeatures, f.to]
    save({ disabledFeatures: next }, `${f.label} ${on ? 'switched on' : 'switched off'}`)
  }

  return (
    <>
      <PageHeader
        title="Modules & Customization"
        description="Set up the workspace for how your company works — which menus are used, the terms used in projects, and who can open what. No IT involvement needed; changes apply immediately."
      />
      <StatGrid cols={4}>
        <StatCard label="Industry template" value={cfg.templateName} hint={cfg.customised.menus || cfg.customised.terminology ? 'customised' : 'as template'} />
        <StatCard label="Menus switched on" value={`${onCount} / ${FEATURES.length}`} progress={(onCount / FEATURES.length) * 100} />
        <StatCard label="Subscription plan" value={cfg.planName} hint={`${cfg.planModules.length} modules included`} />
        <StatCard label="Role access" value={cfg.customised.roles ? 'Customised' : 'Default'} hint={<Link to="/app/settings/users" className="text-primary hover:underline">Manage in Users & Roles</Link>} />
      </StatGrid>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Section title="Industry template" description="Starting configuration for your type of business. Applying a template resets menus and terminology; your data stays.">
          <div className="flex flex-col gap-3">
            <Select value={chosen} onValueChange={setPick} disabled={!canEdit}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a template" />
              </SelectTrigger>
              <SelectContent>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{templates.find((t) => t.id === chosen)?.description}</p>
            {canEdit && (
              <Button onClick={() => setConfirming(true)} disabled={!chosen}>
                <Sparkles /> {chosen === cfg.template?.id ? 'Reset to this template' : 'Apply template'}
              </Button>
            )}
          </div>
        </Section>

        <Section
          title="Terminology & project fields"
          description="The words your company uses. Shown in project forms, lifecycle and team requests."
          className="lg:col-span-2"
          actions={
            canEdit && (
              <>
                {cfg.customised.terminology && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => save({ lifecycle: undefined, projectCategories: undefined, teamRoles: undefined, projectLocation: undefined, projectUnits: undefined }, 'Terminology reset to template')}
                  >
                    <RotateCcw /> Reset
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setEditingTerms(true)}>
                  <Pencil /> Edit
                </Button>
              </>
            )
          }
        >
          <dl className="grid gap-4 text-sm">
            <div>
              <dt className="mb-1.5 text-xs font-medium text-muted-foreground">Project lifecycle stages</dt>
              <dd>
                <Chips items={cfg.lifecycle.map((x, i) => `${i + 1}. ${x}`)} />
              </dd>
            </div>
            <div>
              <dt className="mb-1.5 text-xs font-medium text-muted-foreground">Project categories</dt>
              <dd>
                <Chips items={cfg.projectCategories} />
              </dd>
            </div>
            <div>
              <dt className="mb-1.5 text-xs font-medium text-muted-foreground">Project team roles</dt>
              <dd>
                <Chips items={cfg.teamRoles} />
              </dd>
            </div>
            <div>
              <dt className="mb-1.5 text-xs font-medium text-muted-foreground">Extra project fields</dt>
              <dd className="flex gap-2">
                <StatusBadge status={cfg.projectLocation ? 'Location: on' : 'Location: off'} tone={cfg.projectLocation ? 'success' : 'neutral'} />
                <StatusBadge status={cfg.projectUnits ? 'Units: on' : 'Units: off'} tone={cfg.projectUnits ? 'success' : 'neutral'} />
              </dd>
            </div>
          </dl>
        </Section>
      </div>

      <Section
        title="Menus"
        description="Switch menus on or off for the whole workspace. Menus outside your subscription plan are locked — ask for an upgrade to use them."
        className="mt-4"
        actions={
          canEdit &&
          cfg.customised.menus && (
            <Button size="sm" variant="ghost" onClick={() => save({ disabledFeatures: undefined }, 'Menus reset to template')}>
              <RotateCcw /> Reset to template
            </Button>
          )
        }
      >
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => (
            <div key={g.label}>
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g.label}</h3>
              <ul className="flex flex-col divide-y rounded-lg border">
                {g.items.map((f) => {
                  const inPlan = cfg.inPlan(f)
                  const on = cfg.isOn(f)
                  return (
                    <li key={f.to} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <f.icon className="size-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm">{f.label}</span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {f.locked ? 'Core — always on' : inPlan ? moduleName(f.module) : `Not in ${cfg.planName} plan`}
                          </span>
                        </span>
                      </span>
                      {f.locked || !inPlan ? (
                        <Lock className="size-3.5 shrink-0 text-muted-foreground/60" />
                      ) : (
                        <Switch checked={on} disabled={!canEdit} onCheckedChange={(v) => toggle(f, v)} aria-label={`${f.label} menu`} />
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Apply "${templates.find((t) => t.id === chosen)?.name ?? ''}"?`}
        description="Menus and terminology go back to the template defaults, and the template's cost categories and departments are added if missing. Existing employees, projects, budgets and expenses are not changed. Role access is kept."
        confirmLabel="Apply template"
        onConfirm={() => {
          if (!chosen || !cfg.tenantId) return
          applyTemplate(cfg.tenantId, chosen, session.userName)
          setPick(undefined)
          invalidate()
        }}
      />
      <FormDialog
        open={editingTerms}
        onOpenChange={setEditingTerms}
        title="Edit terminology & project fields"
        description="One item per line. The order of lifecycle stages is the order shown on every project."
        fields={[
          { name: 'lifecycle', label: 'Project lifecycle stages', type: 'lines' },
          { name: 'projectCategories', label: 'Project categories', type: 'lines' },
          { name: 'teamRoles', label: 'Project team roles (besides Project Sponsor & Project Manager)', type: 'lines' },
          { name: 'projectLocation', label: 'Projects have a location', type: 'switch' },
          { name: 'projectUnits', label: 'Projects have a number of units', type: 'switch' },
        ]}
        initial={{ lifecycle: cfg.lifecycle, projectCategories: cfg.projectCategories, teamRoles: cfg.teamRoles, projectLocation: cfg.projectLocation, projectUnits: cfg.projectUnits }}
        onSubmit={(v) =>
          save(
            {
              lifecycle: v.lifecycle as string[],
              projectCategories: v.projectCategories as string[],
              teamRoles: v.teamRoles as string[],
              projectLocation: !!v.projectLocation,
              projectUnits: !!v.projectUnits,
            },
            'Terminology updated',
          )
        }
      />
    </>
  )
}
