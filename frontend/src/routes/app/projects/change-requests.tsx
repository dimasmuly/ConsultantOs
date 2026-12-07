import { createFileRoute } from '@tanstack/react-router'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { ChangeRequestsTable } from '@/features/project-modules'
import { useList } from '@/lib/api'
import { formatIDRCompact, sum } from '@/lib/format'

export const Route = createFileRoute('/app/projects/change-requests')({ component: ChangeRequests })

function ChangeRequests() {
  const crs = useList('changeRequests').data
  return (
    <>
      <PageHeader title="Change Requests" description="Every change in scope, schedule, budget or resources has a description, reason, requester, cost/schedule/resource impact, approval and history." />
      <StatGrid cols={4}>
        <StatCard label="Change requests" value={crs.length} />
        <StatCard label="Pending approval" value={crs.filter((c) => c.status === 'Pending Approval').length} tone="warning" />
        <StatCard label="Approved cost impact" value={formatIDRCompact(sum(crs.filter((c) => ['Approved', 'Implemented'].includes(c.status)), (c) => c.costImpact))} />
        <StatCard label="Schedule impact (approved)" value={`${sum(crs.filter((c) => ['Approved', 'Implemented'].includes(c.status)), (c) => c.scheduleImpactDays)} days`} />
      </StatGrid>
      <div className="mt-6">
        <ChangeRequestsTable />
      </div>
    </>
  )
}
