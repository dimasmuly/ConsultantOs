import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/common/page'
import { CommunicationsTable } from '@/features/project-modules'

export const Route = createFileRoute('/app/projects/communications')({ component: () => (
  <>
    <PageHeader title="Client Communication" description="Meetings, minutes, discussions, feedback, RFIs, action items, change requests and approvals. Communication may happen via PM or consultants, but important information must be documented here." />
    <CommunicationsTable />
  </>
) })
