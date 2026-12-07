/**
 * Workspace configuration — resolved per tenant from DATA, never from code:
 *
 *   subscription plan / provider overrides  → which SaaS modules the tenant may use (tenant.enabledModuleIds)
 *   industry template (provider-managed)    → default menus, terminology and master data
 *   workspace settings (customer-managed)   → the customer's own choices; undefined = inherit template
 *
 * Every menu item (feature) belongs to one SaaS module. A feature is visible when its
 * module is enabled for the tenant AND the workspace has not switched it off AND the
 * user's role has access to it.
 */
import { WORKSPACE_NAV, type NavItem } from '@/components/layout/nav'
import { useList } from './api'
import { db } from './mock/db'
import { useSession } from './session'
import { WORKSPACE_ROLES, type IndustryTemplate, type WorkspaceRole, type WorkspaceSettings } from './types'

export type Feature = NavItem & { group: string }

export const FEATURES: Feature[] = WORKSPACE_NAV.flatMap((g) => g.items.map((item) => ({ ...item, group: g.label })))

/** Menus the Workspace Admin can never lose access to (prevents locking yourself out). */
const ADMIN_LOCKED = ['/app/settings/modules', '/app/settings/users']
export const isAdminLocked = (path: string, role: string) => role === 'Workspace Admin' && ADMIN_LOCKED.includes(path)

export const FALLBACK_TEMPLATE_ID = 'tpl-consulting'

/** Feature that owns a path — the longest matching menu path (detail pages belong to their list menu). */
export function featureOf(path: string): Feature | undefined {
  const p = path.replace(/\/$/, '') || '/app'
  let best: Feature | undefined
  for (const f of FEATURES) {
    const match = p === f.to || (f.to !== '/app' && p.startsWith(`${f.to}/`))
    if (match && (!best || f.to.length > best.to.length)) best = f
  }
  return best
}

export function templateIdOf(settings?: WorkspaceSettings) {
  // `vertical` is the legacy field from older stored demo data
  return settings?.templateId ?? (settings?.vertical === 'property' ? 'tpl-property' : FALLBACK_TEMPLATE_ID)
}

export interface WorkspaceConfig {
  tenantId: string | null
  settings?: WorkspaceSettings
  template?: IndustryTemplate
  templateName: string
  planName: string
  /** SaaS modules enabled for the tenant (plan defaults + provider overrides) */
  planModules: string[]
  disabledFeatures: string[]
  lifecycle: string[]
  projectCategories: string[]
  teamRoles: string[]
  projectLocation: boolean
  projectUnits: boolean
  roleAccess: Record<string, WorkspaceRole[]>
  /** Which config fields the workspace has customised (vs inherited from the template) */
  customised: { menus: boolean; terminology: boolean; roles: boolean }
  inPlan: (f: Feature) => boolean
  isOn: (f: Feature) => boolean
  /** Is the feature owning this path switched on? */
  has: (path: string) => boolean
  rolesFor: (f: Feature) => WorkspaceRole[]
  canAccess: (f: Feature, role: string) => boolean
}

export function resolveConfig(tenantId: string | null | undefined): WorkspaceConfig {
  const settings = tenantId ? db.listAll('workspaceSettings').find((s) => s.tenantId === tenantId) : undefined
  const tenant = tenantId ? db.listAll('tenants').find((t) => t.id === tenantId) : undefined
  const template = db.listAll('industryTemplates').find((t) => t.id === templateIdOf(settings))
  const plan = db.listAll('plans').find((p) => p.id === tenant?.planId)
  const planModules = tenant?.enabledModuleIds ?? plan?.moduleIds ?? db.listAll('saasModules').map((m) => m.id)
  const disabledFeatures = settings?.disabledFeatures ?? template?.disabledFeatures ?? []
  const roleAccess = settings?.roleAccess ?? {}

  const inPlan = (f: Feature) => !!f.locked || !f.module || planModules.includes(f.module)
  const isOn = (f: Feature) => !!f.locked || (inPlan(f) && !disabledFeatures.includes(f.to))
  const rolesFor = (f: Feature): WorkspaceRole[] => {
    const r = roleAccess[f.to] ?? (f.roles as WorkspaceRole[] | undefined) ?? [...WORKSPACE_ROLES]
    return ADMIN_LOCKED.includes(f.to) && !r.includes('Workspace Admin') ? [...r, 'Workspace Admin'] : r
  }

  return {
    tenantId: tenantId ?? null,
    settings,
    template,
    templateName: template?.name ?? 'Custom',
    planName: plan?.name ?? '—',
    planModules,
    disabledFeatures,
    lifecycle: settings?.lifecycle ?? template?.lifecycle ?? [],
    projectCategories: settings?.projectCategories ?? template?.projectCategories ?? [],
    teamRoles: settings?.teamRoles ?? template?.teamRoles ?? [],
    projectLocation: settings?.projectLocation ?? template?.projectLocation ?? false,
    projectUnits: settings?.projectUnits ?? template?.projectUnits ?? false,
    roleAccess,
    customised: {
      menus: settings?.disabledFeatures !== undefined,
      terminology: [settings?.lifecycle, settings?.projectCategories, settings?.teamRoles, settings?.projectLocation, settings?.projectUnits].some((v) => v !== undefined),
      roles: Object.keys(roleAccess).length > 0,
    },
    inPlan,
    isOn,
    has: (path) => {
      const f = featureOf(path)
      return f ? isOn(f) : true
    },
    rolesFor,
    canAccess: (f, role) => isOn(f) && rolesFor(f).includes(role as WorkspaceRole),
  }
}

/** Configuration of the signed-in workspace. Re-evaluates whenever workspace data changes. */
export function useWorkspaceConfig(): WorkspaceConfig {
  const { session } = useSession()
  // subscribe to changes (every mutation invalidates queries); values are read synchronously
  // below so the very first render already has the right menus.
  useList('workspaceSettings')
  useList('tenants')
  useList('industryTemplates')
  return resolveConfig(session?.mode === 'workspace' ? session.tenantId : null)
}
