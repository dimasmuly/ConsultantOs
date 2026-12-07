import type { ReactNode } from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Building2, ChevronsUpDown, Hexagon, LogOut, Moon, RotateCcw, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { db } from '@/lib/mock/db'
import { initials } from '@/lib/format'
import { PROVIDER_USER, availableRoles, roleEmployee, useSession } from '@/lib/session'
import { DEMO_WORKSPACES } from '@/lib/tenants'
import { featureOf, useWorkspaceConfig } from '@/lib/workspace-config'
import { EmptyState } from '@/components/common/page'
import { type ProviderRole, type WorkspaceRole } from '@/lib/types'
import { useList } from '@/lib/api'
import type { NavGroup } from './nav'

export function AppShell({ nav, children, area }: { nav: NavGroup[]; children: ReactNode; area: 'workspace' | 'provider' }) {
  const { session } = useSession()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const approvals = useList('approvals').data
  const pendingForMe =
    session?.mode === 'workspace' ? approvals.filter((a) => a.status === 'Pending' && a.steps.find((s) => s.status === 'Pending')?.role === session.role).length : 0
  const tenantName = session?.mode === 'workspace' ? (db.listAll('tenants').find((t) => t.id === session.tenantId)?.name ?? 'Workspace') : 'ConsultingOS'
  const cfg = useWorkspaceConfig()
  const role = session?.role ?? ''

  // Workspace menus come from data: plan modules × workspace switches × role access.
  const visible = nav
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => {
        if (area === 'provider') return !i.roles || (session && i.roles.includes(session.role as never))
        const f = featureOf(i.to)
        return f ? cfg.canAccess(f, role) : true
      }),
    }))
    .filter((g) => g.items.length)
  const home = area === 'provider' ? '/provider' : (visible[0]?.items[0]?.to ?? '/app/me')

  const current = area === 'workspace' ? featureOf(pathname) : undefined
  const blocked: { title: string; description: string } | null = !current
    ? null
    : !cfg.inPlan(current)
      ? { title: 'Module not included in your plan', description: `"${current.label}" is not part of the ${cfg.planName} plan. Ask your Workspace Admin to upgrade the subscription.` }
      : !cfg.isOn(current)
        ? { title: 'Module switched off', description: `"${current.label}" is switched off for this workspace. A Workspace Admin can turn it on in Workspace → Modules & Customization.` }
        : !cfg.canAccess(current, role)
          ? { title: 'No access for your role', description: `The ${role} role has no access to "${current.label}". Access is managed in Workspace → Users & Roles.` }
          : null

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" asChild>
                <Link to={home as never}>
                  <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                    <Hexagon className="size-4" />
                  </div>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">ConsultingOS</span>
                    <span className="truncate text-xs text-muted-foreground">{area === 'provider' ? 'SaaS Provider Console' : tenantName}</span>
                  </div>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          {visible.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => {
                    const active = item.exact ? pathname === item.to || pathname === `${item.to}/` : pathname === item.to || pathname.startsWith(`${item.to}/`)
                    return (
                      <SidebarMenuItem key={item.to}>
                        <SidebarMenuButton asChild isActive={active} tooltip={item.label}>
                          <Link to={item.to as never}>
                            <item.icon />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                        {item.to === '/app/approvals' && pendingForMe > 0 && <SidebarMenuBadge>{pendingForMe}</SidebarMenuBadge>}
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter>
          <UserMenu />
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
          <span className="hidden truncate text-sm text-muted-foreground sm:inline">{area === 'provider' ? 'SaaS Provider Management' : 'Customer Business Workspace'}</span>
          {area === 'workspace' && <span className="hidden rounded-full border px-2 py-0.5 text-xs text-muted-foreground md:inline">{cfg.templateName}</span>}
          <div className="ml-auto flex items-center gap-2">
            <RoleSwitcher />
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] min-w-0 flex-1 p-4 md:p-6">
          {blocked ? <EmptyState title={blocked.title} description={blocked.description} /> : children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <Button variant="ghost" size="icon-sm" aria-label="Toggle theme" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
      {resolvedTheme === 'dark' ? <Sun /> : <Moon />}
    </Button>
  )
}

function RoleSwitcher() {
  const { session, signInWorkspace, signInProvider } = useSession()
  if (!session) return null
  const roles: string[] = session.mode === 'workspace' ? availableRoles(session.tenantId) : (Object.keys(PROVIDER_USER) as ProviderRole[])
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <span className="hidden text-muted-foreground sm:inline">Role:</span>
          <span className="font-medium">{session.role}</span>
          <ChevronsUpDown className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Demo: switch role to see role-based access</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={session.role}
          onValueChange={(r) => {
            if (session.mode === 'workspace') signInWorkspace(r as WorkspaceRole, session.tenantId)
            else signInProvider(r as ProviderRole)
            toast.message(`Now viewing as ${r}`)
          }}
        >
          {roles.map((r) => (
            <DropdownMenuRadioItem key={r} value={r}>
              <span className="flex-1">{r}</span>
              <span className="text-xs text-muted-foreground">{session.mode === 'workspace' ? roleEmployee(session.tenantId, r as WorkspaceRole).name : PROVIDER_USER[r as ProviderRole]}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function UserMenu() {
  const { session, signOut, signInWorkspace } = useSession()
  const navigate = useNavigate()
  const qc = useQueryClient()
  if (!session) return null
  // demo workspaces first, then every workspace provisioned from the provider console
  const demoIds: string[] = DEMO_WORKSPACES.map((w) => w.tenantId)
  const provisioned = new Set(db.listAll('workspaceSettings').map((x) => x.tenantId))
  const all = db.listAll('tenants').filter((t) => t.status === 'Active' && (demoIds.includes(t.id) || provisioned.has(t.id)))
  const tenants = [...all.filter((t) => demoIds.includes(t.id)), ...all.filter((t) => !demoIds.includes(t.id))]
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">{initials(session.userName)}</span>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{session.userName}</span>
                <span className="truncate text-xs text-muted-foreground">{session.role}</span>
              </div>
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-64">
            {session.mode === 'workspace' && (
              <>
                <DropdownMenuLabel className="text-xs text-muted-foreground">Switch workspace (tenant isolation demo)</DropdownMenuLabel>
                {tenants.map((t) => (
                  <DropdownMenuItem
                    key={t.id}
                    onClick={() => {
                      const roles = availableRoles(t.id)
                      const next = roles.includes(session.role) ? session.role : roles[0]
                      signInWorkspace(next, t.id)
                      qc.invalidateQueries()
                      navigate({ to: next === 'Employee' ? '/app/me' : '/app' })
                    }}
                  >
                    <Building2 />
                    <span className="truncate">{t.name}</span>
                    {t.id === session.tenantId && <span className="ml-auto text-xs text-primary">current</span>}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem
              onClick={() => {
                db.reset()
                qc.invalidateQueries()
                toast.success('Demo data reset')
              }}
            >
              <RotateCcw />
              Reset demo data
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                signOut()
                navigate({ to: '/login' })
              }}
            >
              <LogOut />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
