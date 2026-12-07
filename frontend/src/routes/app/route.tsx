import { Navigate, Outlet, createFileRoute } from '@tanstack/react-router'
import { AppShell } from '@/components/layout/app-shell'
import { WORKSPACE_NAV } from '@/components/layout/nav'
import { useSession } from '@/lib/session'

export const Route = createFileRoute('/app')({ component: WorkspaceLayout })

function WorkspaceLayout() {
  const { session } = useSession()
  if (!session || session.mode !== 'workspace') return <Navigate to="/login" />
  return (
    <AppShell nav={WORKSPACE_NAV} area="workspace">
      <Outlet />
    </AppShell>
  )
}
