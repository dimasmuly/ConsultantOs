import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { db, setCurrentTenant } from './mock/db'
import { TENANT_ALPHA, TENANT_GRIYA } from './tenants'
import { WORKSPACE_ROLES, type ProviderRole, type WorkspaceRole } from './types'

export type Session =
  | { mode: 'provider'; role: ProviderRole; userName: string; tenantId: null; employeeId?: undefined }
  | { mode: 'workspace'; role: WorkspaceRole; userName: string; tenantId: string; employeeId: string }

/** Demo identities: which employee "logs in" for each workspace role. */
export const ROLE_EMPLOYEE: Record<WorkspaceRole, { id: string; name: string }> = {
  Director: { id: 'e1', name: 'Budi Santoso' },
  HR: { id: 'e3', name: 'Rina Kusuma' },
  'Department Head': { id: 'e2', name: 'Sari Wulandari' },
  'Project Manager': { id: 'e5', name: 'Andi Pratama' },
  Finance: { id: 'e4', name: 'Dewi Lestari' },
  'Business Development': { id: 'e6', name: 'Hendra Wijaya' },
  Employee: { id: 'e10', name: 'Putri Ayu' },
  'Workspace Admin': { id: 'e17', name: 'Fajar Nugroho' },
}

/** Demo identities for the property-developer tenant. */
export const PROPERTY_ROLE_EMPLOYEE: Record<WorkspaceRole, { id: string; name: string }> = {
  Director: { id: 'g-e1', name: 'Hendro Wibisono' },
  HR: { id: 'g-e3', name: 'Ratih Permatasari' },
  'Department Head': { id: 'g-e2', name: 'Gilang Ramadhan' },
  'Project Manager': { id: 'g-e5', name: 'Arief Kurniawan' },
  Finance: { id: 'g-e4', name: 'Melati Sukma' },
  'Business Development': { id: 'g-e6', name: 'Yoga Pratama' },
  Employee: { id: 'g-e10', name: 'Rendi Saputra' },
  'Workspace Admin': { id: 'g-e17', name: 'Sinta Larasati' },
}

function activeUsers(tenantId: string) {
  return db.listAll('workspaceUsers').filter((u) => u.tenantId === tenantId && u.status !== 'Disabled')
}

/**
 * Which person "logs in" for a role. Seeded demo workspaces use fixed identities; every
 * other workspace resolves the role from its own Users & Roles data (first user holding it,
 * falling back to the Workspace Admin).
 */
export function roleEmployee(tenantId: string | null | undefined, role: WorkspaceRole): { id: string; name: string } {
  if (!tenantId || tenantId === TENANT_ALPHA) return ROLE_EMPLOYEE[role]
  if (tenantId === TENANT_GRIYA) return PROPERTY_ROLE_EMPLOYEE[role]
  const users = activeUsers(tenantId)
  const u = users.find((x) => x.roles.includes(role)) ?? users.find((x) => x.roles.includes('Workspace Admin')) ?? users[0]
  if (u) return { id: u.employeeId ?? u.id, name: u.name }
  return { id: `${tenantId}-admin`, name: db.listAll('tenants').find((t) => t.id === tenantId)?.adminName ?? 'Workspace Admin' }
}

/** Roles that can be used to sign in to a workspace (demo workspaces: all roles). */
export function availableRoles(tenantId: string | null | undefined): WorkspaceRole[] {
  if (!tenantId || tenantId === TENANT_ALPHA || tenantId === TENANT_GRIYA) return WORKSPACE_ROLES
  const held = new Set(activeUsers(tenantId).flatMap((u) => u.roles))
  const roles = WORKSPACE_ROLES.filter((r) => held.has(r))
  return roles.length ? roles : ['Workspace Admin']
}

export const PROVIDER_USER: Record<ProviderRole, string> = {
  'SaaS Admin': 'Arya Wiratama',
  Sales: 'Rafi Hakim',
  'Customer Success': 'Wahyu Firmansyah',
  Support: 'Bagus Aditya',
  'SaaS Finance': 'Ayu Kartini',
}

const KEY = 'consultingos-session'

function load(): Session | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

interface Ctx {
  session: Session | null
  signInWorkspace: (role: WorkspaceRole, tenantId?: string) => void
  signInProvider: (role: ProviderRole) => void
  signOut: () => void
}

const SessionContext = createContext<Ctx | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(load)
  // keep mock DB scoped to the active tenant (emulates RLS)
  setCurrentTenant(session?.mode === 'workspace' ? session.tenantId : null)

  const value = useMemo<Ctx>(() => {
    const save = (s: Session | null) => {
      try {
        if (s) localStorage.setItem(KEY, JSON.stringify(s))
        else localStorage.removeItem(KEY)
      } catch {
        /* ignore */
      }
      setCurrentTenant(s?.mode === 'workspace' ? s.tenantId : null)
      setSession(s)
    }
    return {
      session,
      signInWorkspace: (role, tenantId = 't1') => {
        const who = roleEmployee(tenantId, role)
        save({ mode: 'workspace', role, tenantId, employeeId: who.id, userName: who.name })
      },
      signInProvider: (role) => save({ mode: 'provider', role, userName: PROVIDER_USER[role], tenantId: null }),
      signOut: () => save(null),
    }
  }, [session])

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside SessionProvider')
  return ctx
}

/** Workspace session (throws if used outside the workspace area). */
export function useWorkspace() {
  const { session } = useSession()
  if (!session || session.mode !== 'workspace') throw new Error('Not in a workspace session')
  return session
}

export function hasRole(session: Session | null, ...roles: string[]) {
  return !!session && roles.includes(session.role)
}
