import { Navigate, Outlet, createFileRoute } from '@tanstack/react-router'
import { AppShell } from '@/components/layout/app-shell'
import { PROVIDER_NAV } from '@/components/layout/nav'
import { useSession } from '@/lib/session'

export const Route = createFileRoute('/provider')({ component: ProviderLayout })

function ProviderLayout() {
  const { session } = useSession()
  if (!session || session.mode !== 'provider') return <Navigate to="/login" />
  return (
    <AppShell nav={PROVIDER_NAV} area="provider">
      <Outlet />
    </AppShell>
  )
}
