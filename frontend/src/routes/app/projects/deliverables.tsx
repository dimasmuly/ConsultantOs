import { createFileRoute } from '@tanstack/react-router'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { DeliverablesTable } from '@/features/project-modules'
import { useList } from '@/lib/api'
import { TODAY } from '@/lib/format'

export const Route = createFileRoute('/app/projects/deliverables')({ component: Deliverables })

function Deliverables() {
  const d = useList('deliverables').data
  const reviewed = d.filter((x) => ['Accepted', 'Client Revision Required', 'Rejected'].includes(x.status))
  return (
    <>
      <PageHeader title="Deliverable Management" description="Draft → Internal Review → Approved Internally → Submitted to Client → Accepted (or revision loops). Use row actions to move a deliverable through review." />
      <StatGrid cols={4}>
        <StatCard label="Deliverables" value={d.length} />
        <StatCard label="In internal review" value={d.filter((x) => x.status === 'Internal Review').length} />
        <StatCard label="Waiting for client" value={d.filter((x) => x.status === 'Submitted to Client').length} />
        <StatCard label="Acceptance rate" value={`${reviewed.length ? Math.round((reviewed.filter((x) => x.status === 'Accepted').length / reviewed.length) * 100) : 0}%`} hint={`${d.filter((x) => x.targetDate < TODAY && !['Accepted', 'Submitted to Client'].includes(x.status)).length} past target date`} />
      </StatGrid>
      <div className="mt-6">
        <DeliverablesTable />
      </div>
    </>
  )
}
