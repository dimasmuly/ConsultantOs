import { createFileRoute, Link } from '@tanstack/react-router'
import { addMonths, endOfMonth, format, parseISO } from 'date-fns'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EntityApproval } from '@/components/common/approval-panel'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { PageHeader, Section, WorkflowSteps } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { allocationStatus } from '@/lib/calc'
import { TODAY, formatDate, sum } from '@/lib/format'
import { useNames, useSettings } from '@/lib/lookups'
import type { ResourceRequest } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/app/projects/resources')({ component: ResourcePlanning })

const FLOW = ['PM requests', 'Competency & capacity', 'Availability check', 'Dept. Head review', 'Assignment approved', 'Employee accepts']
const stage: Record<ResourceRequest['status'], number> = { Draft: 0, 'Pending Review': 3, Approved: 4, Rejected: 3, Accepted: 5 }

function ResourcePlanning() {
  const names = useNames()
  const settings = useSettings()
  const employees = useList('employees').data.filter((e) => e.status === 'Active')
  const members = useList('projectMembers').data
  const projects = useList('projects').data
  const requests = useList('resourceRequests').data
  const active = ['Approved', 'Planning', 'In Progress', 'Under Review', 'On Hold']
  const months = Array.from({ length: 6 }, (_, i) => format(addMonths(parseISO(`${TODAY.slice(0, 7)}-01`), i - 1), 'yyyy-MM'))

  const allocIn = (empId: string, month: string) => {
    const start = `${month}-01`
    const end = format(endOfMonth(parseISO(start)), 'yyyy-MM-dd')
    return sum(
      members.filter((m) => m.employeeId === empId && m.startDate <= end && m.endDate >= start && active.includes(projects.find((p) => p.id === m.projectId)?.status ?? '') && !(projects.find((p) => p.id === m.projectId)?.status === 'On Hold' && m.endDate < TODAY)),
      (m) => m.allocation,
    )
  }
  const consultants = employees.filter((e) => members.some((m) => m.employeeId === e.id && m.allocation > 0))

  const cols: Columns<ResourceRequest> = [
    { id: 'project', header: 'Project', accessorFn: (r) => names.projectCode(r.projectId) },
    { id: 'role', header: 'Role needed', accessorFn: (r) => r.role, cell: ({ row }) => <div><div className="font-medium">{row.original.role}</div><div className="text-xs text-muted-foreground">{names.competency(row.original.competencyId)}</div></div> },
    { id: 'alloc', header: 'Allocation', accessorFn: (r) => r.allocation, ...right, cell: ({ getValue }) => `${getValue()}%` },
    { id: 'candidate', header: 'Candidate', accessorFn: (r) => names.employee(r.candidateId) },
    { id: 'period', header: 'Period', accessorFn: (r) => r.startDate, cell: ({ row }) => <span className="text-xs">{formatDate(row.original.startDate, 'd MMM yy')} – {formatDate(row.original.endDate, 'd MMM yy')}</span> },
    { id: 'by', header: 'Requested by', accessorFn: (r) => names.employee(r.requestedById) },
    { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
  ]

  return (
    <>
      <PageHeader title="Resource Planning" description="Employees can be assigned to several projects. Allocation is checked against company thresholds before assignments are approved." />
      <Tabs defaultValue="heatmap">
        <TabsList>
          <TabsTrigger value="heatmap">Allocation heatmap</TabsTrigger>
          <TabsTrigger value="requests">Resource requests ({requests.filter((r) => r.status === 'Pending Review').length})</TabsTrigger>
        </TabsList>
        <TabsContent value="heatmap" className="mt-4">
          <Section
            title="Monthly allocation by employee"
            description="Sum of project allocation % per month"
            actions={
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><span className="size-3 rounded bg-info/20" />Available</span>
                <span className="inline-flex items-center gap-1"><span className="size-3 rounded bg-success/30" />Optimal</span>
                <span className="inline-flex items-center gap-1"><span className="size-3 rounded bg-destructive/25" />Overallocated</span>
              </div>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-separate border-spacing-1 text-sm">
                <thead>
                  <tr className="text-xs text-muted-foreground">
                    <th className="text-left font-medium">Employee</th>
                    {months.map((m) => (
                      <th key={m} className={cn('font-medium', m === TODAY.slice(0, 7) && 'text-primary')}>{format(parseISO(`${m}-01`), 'MMM yy')}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {consultants.map((e) => (
                    <tr key={e.id}>
                      <td className="pr-3 whitespace-nowrap">
                        <Link to="/app/people/employees/$employeeId" params={{ employeeId: e.id }} className="hover:underline">{e.name}</Link>
                        <div className="text-xs text-muted-foreground">{names.position(e.positionId)}</div>
                      </td>
                      {months.map((m) => {
                        const a = allocIn(e.id, m)
                        const st = allocationStatus(a, settings)
                        const projs = members.filter((x) => x.employeeId === e.id && x.allocation > 0 && x.startDate.slice(0, 7) <= m && x.endDate.slice(0, 7) >= m)
                        return (
                          <td key={m} className="p-0">
                            <div
                              title={projs.map((x) => `${names.projectCode(x.projectId)} ${x.allocation}%`).join('\n')}
                              className={cn(
                                'flex h-10 items-center justify-center rounded text-xs font-semibold tabular-nums',
                                a === 0 && 'bg-muted/40 text-muted-foreground',
                                a > 0 && st === 'Available' && 'bg-info/15 text-info',
                                st === 'Optimal' && 'bg-success/25 text-success',
                                st === 'Overallocated' && 'bg-destructive/20 text-destructive',
                              )}
                            >
                              {a}%
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </TabsContent>
        <TabsContent value="requests" className="mt-4 flex flex-col gap-4">
          <WorkflowSteps steps={FLOW} current={2} />
          <DataTable data={requests} columns={cols} filters={[{ id: 'status', label: 'Status' }]} />
          <div className="grid gap-4 md:grid-cols-2">
            {requests
              .filter((r) => r.status === 'Pending Review')
              .map((r) => (
                <Section key={r.id} title={`${r.role} ${r.allocation}% → ${names.projectCode(r.projectId)}`} description={r.note}>
                  <div className="mb-3 overflow-x-auto"><WorkflowSteps steps={FLOW} current={stage[r.status]} /></div>
                  <p className="mb-3 text-xs text-muted-foreground">
                    Candidate {names.employee(r.candidateId)} current load: <span className="font-semibold text-foreground">{allocIn(r.candidateId ?? '', TODAY.slice(0, 7))}%</span> → after assignment{' '}
                    <span className="font-semibold text-foreground">{allocIn(r.candidateId ?? '', TODAY.slice(0, 7)) + r.allocation}%</span>
                  </p>
                  <EntityApproval entityType="resourceRequest" entityId={r.id} />
                </Section>
              ))}
          </div>
        </TabsContent>
      </Tabs>
    </>
  )
}
