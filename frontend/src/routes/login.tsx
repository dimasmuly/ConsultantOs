import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ArrowRight, Building2, Check, FolderKanban, Hexagon, Info, Lock, Mail, ServerCog, Sparkles, TrendingUp, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PROVIDER_USER, availableRoles, roleEmployee, useSession } from '@/lib/session'
import { db } from '@/lib/mock/db'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DEMO_WORKSPACES } from '@/lib/tenants'
import { resolveConfig } from '@/lib/workspace-config'
import { type ProviderRole, type WorkspaceRole } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/login')({ component: Login })

/** Industry-neutral role descriptions — what each role does in any customer workspace. */
const ROLE_HINT: Record<WorkspaceRole, string> = {
  Director: 'Company dashboard, final approvals',
  HR: 'Organization, KPI, evaluation cycles',
  'Department Head': 'Department performance & team capacity',
  'Project Manager': 'Projects, phases, team, budgets',
  Finance: 'Budgets, expenses, cost control',
  'Business Development': 'Clients, pipeline, growth targets',
  Employee: 'My tasks, KPI self-assessment',
  'Workspace Admin': 'Users, roles, modules & customization',
}

const PROVIDER_HINT: Record<ProviderRole, string> = {
  'SaaS Admin': 'Tenants, plans, platform settings',
  Sales: 'Pipeline, trials, new subscriptions',
  'Customer Success': 'Onboarding, health scores, renewals',
  Support: 'Tickets, incidents, tenant assistance',
  'SaaS Finance': 'Billing, subscriptions, revenue',
}

const PILLARS = [
  { icon: Users, title: 'People Performance', desc: 'KPI, evaluation cycles and capacity' },
  { icon: FolderKanban, title: 'Project Performance', desc: 'Phases, milestones, risks and change requests' },
  { icon: TrendingUp, title: 'Business Performance', desc: 'Budgets, expenses, approvals and profitability' },
]

type AreaKey = 'workspace' | 'provider'

/** Every customer workspace that can be opened: demo companies plus those provisioned in the provider console. */
function customerWorkspaces() {
  const demo: string[] = DEMO_WORKSPACES.map((w) => w.tenantId)
  const configured = new Set(db.listAll('workspaceSettings').map((s) => s.tenantId))
  const tenants = db.listAll('tenants')
  const rows = [
    ...demo.map((id) => tenants.find((t) => t.id === id)).filter((t) => !!t),
    ...tenants.filter((t) => t.status === 'Active' && configured.has(t.id) && !demo.includes(t.id)),
  ]
  return rows.map((t) => ({ id: t.id, name: t.name, industry: resolveConfig(t.id).templateName, adminEmail: t.adminEmail }))
}

const YEAR = new Date().getFullYear()

const initials = (name: string) =>
  name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()

function Login() {
  const { signInWorkspace, signInProvider } = useSession()
  const navigate = useNavigate()
  const workspaces = customerWorkspaces()
  const [area, setArea] = useState<AreaKey>('workspace')
  const [role, setRole] = useState<string>('Director')
  const [pickedTenant, setPickedTenant] = useState<string>()

  const tenantId = area === 'provider' ? null : (pickedTenant ?? workspaces[0]?.id ?? null)
  const ws = workspaces.find((w) => w.id === tenantId)
  const roles = area === 'provider' ? (Object.keys(PROVIDER_USER) as ProviderRole[]) : availableRoles(tenantId)

  const go = () => {
    if (area === 'workspace') {
      if (!tenantId) return
      signInWorkspace(role as WorkspaceRole, tenantId)
      navigate({ to: role === 'Employee' ? '/app/me' : '/app' })
    } else {
      signInProvider(role as ProviderRole)
      navigate({ to: '/provider' })
    }
  }

  const domain = DEMO_WORKSPACES.find((w) => w.tenantId === tenantId)?.domain ?? ws?.adminEmail.split('@')[1] ?? 'consultingos.id'
  const personOf = (r: string) => (area === 'provider' ? PROVIDER_USER[r as ProviderRole] : roleEmployee(tenantId, r as WorkspaceRole)?.name) ?? 'User'
  const hintOf = (r: string) => (area === 'provider' ? PROVIDER_HINT[r as ProviderRole] : ROLE_HINT[r as WorkspaceRole])
  const person = personOf(role)
  const userEmail = tenantId ? db.listAll('workspaceUsers').find((u) => u.tenantId === tenantId && u.name === person)?.email : undefined
  const email = userEmail ?? `${person.split(' ')[0].toLowerCase()}@${domain}`

  const AREAS: { key: AreaKey; label: string; sub: string; icon: typeof Building2 }[] = [
    { key: 'workspace', label: 'Customer workspace', sub: `${workspaces.length} companies · any industry`, icon: Building2 },
    { key: 'provider', label: 'SaaS Provider', sub: 'ConsultingOS console', icon: ServerCog },
  ]
  const pickRole = (k: AreaKey, id: string | null) => {
    const available = k === 'provider' ? (Object.keys(PROVIDER_USER) as string[]) : availableRoles(id)
    setRole(available.includes('Director') ? 'Director' : available[0])
  }

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Brand panel — fixed dark palette so it looks the same in light & dark themes */}
      <aside className="relative hidden overflow-hidden bg-[oklch(0.2_0.05_265)] text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.15]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)',
            backgroundSize: '24px 24px',
            maskImage: 'radial-gradient(ellipse at 30% 40%, black 20%, transparent 75%)',
          }}
        />
        <div aria-hidden className="pointer-events-none absolute -top-40 -left-32 size-[32rem] rounded-full bg-[oklch(0.55_0.2_265)] opacity-40 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-40 -bottom-48 size-[28rem] rounded-full bg-[oklch(0.6_0.15_200)] opacity-25 blur-3xl" />

        <div className="relative flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20 backdrop-blur">
            <Hexagon className="size-5" />
          </div>
          <span className="text-lg font-semibold tracking-tight">ConsultingOS</span>
        </div>

        <div className="relative max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/80 ring-1 ring-white/15">
            <Sparkles className="size-3.5" /> Business operating platform for project-based companies
          </span>
          <h1 className="mt-6 text-4xl leading-[1.1] font-semibold tracking-tight text-balance xl:text-5xl">
            One platform to manage{' '}
            <span className="bg-gradient-to-r from-[oklch(0.82_0.11_255)] to-[oklch(0.85_0.1_195)] bg-clip-text text-transparent">People, Projects,</span> and Business
            Performance.
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-white/65">
            From KPI and evaluations to project delivery, budgets, invoices and profitability — all in one integrated workspace.
          </p>

          <ul className="mt-10 flex flex-col gap-3">
            {PILLARS.map(({ icon: Icon, title, desc }) => (
              <li key={title} className="flex items-center gap-4 rounded-xl bg-white/[0.04] p-3 pr-5 ring-1 ring-white/10 backdrop-blur-sm">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
                  <Icon className="size-5 text-[oklch(0.85_0.09_255)]" />
                </div>
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-sm text-white/55">{desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center justify-between text-xs text-white/45">
          <span>© {YEAR} ConsultingOS</span>
          <span>Demo environment</span>
        </div>
      </aside>

      {/* Sign-in */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-lg">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Hexagon className="size-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight">ConsultingOS</span>
          </div>

          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Welcome back</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">Pick a company workspace (or the provider console) and a role.</p>
            </div>
            <span className="mt-1 shrink-0 rounded-full border border-warning/30 bg-warning/10 px-2.5 py-0.5 text-xs font-medium text-warning">Demo</span>
          </div>

          <div className="mt-8 flex flex-col gap-6">
            {/* Area */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {AREAS.map(({ key, label, sub, icon: Icon }) => {
                const active = area === key
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setArea(key)
                      pickRole(key, key === 'provider' ? null : tenantId)
                    }}
                    className={cn(
                      'relative flex flex-col items-start gap-3 rounded-xl border p-4 text-left transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      active ? 'border-primary bg-primary/[0.06] shadow-sm ring-1 ring-primary' : 'hover:border-foreground/20 hover:bg-muted/50',
                    )}
                  >
                    <div className={cn('flex size-9 items-center justify-center rounded-lg transition-colors', active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                      <Icon className="size-[18px]" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{label}</p>
                      <p className="text-xs text-muted-foreground">{sub}</p>
                    </div>
                    <span
                      className={cn(
                        'absolute top-3 right-3 flex size-5 items-center justify-center rounded-full border transition-all',
                        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                      )}
                    >
                      {active && <Check className="size-3" strokeWidth={3} />}
                    </span>
                  </button>
                )
              })}
            </div>

            {area === 'workspace' && (
              <div className="flex flex-col gap-2">
                <Label className="text-sm">Company</Label>
                <Select
                  value={tenantId ?? ''}
                  onValueChange={(id) => {
                    setPickedTenant(id)
                    pickRole('workspace', id)
                  }}
                >
                  <SelectTrigger className="h-auto min-h-10 w-full py-2">
                    <SelectValue placeholder="Select a company" />
                  </SelectTrigger>
                  <SelectContent>
                    {workspaces.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        <span className="flex flex-col items-start">
                          <span>{w.name}</span>
                          <span className="text-xs text-muted-foreground">{w.industry}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Role */}
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <Label className="text-sm">Role</Label>
                <span className="text-xs text-muted-foreground">{roles.length} available</span>
              </div>
              <div role="radiogroup" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {roles.map((r) => {
                  const active = role === r
                  const name = personOf(r)
                  return (
                    <button
                      key={r}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setRole(r)}
                      className={cn(
                        'flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                        active ? 'border-primary bg-primary/[0.06] ring-1 ring-primary' : 'hover:border-foreground/20 hover:bg-muted/50',
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors',
                          active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                        )}
                      >
                        {initials(name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{r}</span>
                        <span className="block truncate text-xs text-muted-foreground">{name}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-xs text-muted-foreground">
                <Info className="mt-px size-3.5 shrink-0" />
                <span>
                  <span className="font-medium text-foreground">{role}</span> — {hintOf(role)}
                </span>
              </p>
            </div>

            {/* Email */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="email" className="text-sm">
                Email
              </Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="email" readOnly value={email} className="h-10 pl-9 text-muted-foreground" />
              </div>
            </div>

            <Button onClick={go} size="lg" className="h-11 w-full text-sm">
              Continue as {person} <ArrowRight />
            </Button>

            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3" /> Data is stored locally in your browser.
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
