import { Navigate, createFileRoute } from '@tanstack/react-router'
import { useSession } from '@/lib/session'

export const Route = createFileRoute('/')({ component: Index })

function Index() {
  const { session } = useSession()
  if (!session) return <Navigate to="/login" />
  if (session.mode === 'provider') return <Navigate to="/provider" />
  return <Navigate to={session.role === 'Employee' ? '/app/me' : '/app'} />
}
