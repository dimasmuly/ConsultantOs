import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import { Check, ChevronLeft, ChevronRight, Plus, Send, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DataTable, right, type Columns } from '@/components/common/data-table'
import { EmptyState, PageHeader, Person, Section } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useInvalidate, useList } from '@/lib/api'
import { TODAY, formatDate, formatIDR, sum } from '@/lib/format'
import { db } from '@/lib/mock/db'
import { useNames } from '@/lib/lookups'
import { hasRole, useWorkspace } from '@/lib/session'
import type { TimesheetEntry } from '@/lib/types'

export const Route = createFileRoute('/app/projects/timesheets')({ component: Timesheets })

function Timesheets() {
  const session = useWorkspace()
  const isApprover = hasRole(session, 'Project Manager', 'Director', 'Department Head')
  const isFinance = hasRole(session, 'Finance', 'Director')
  return (
    <>
      <PageHeader title="Timesheet & Work Log" description="Daily work log per project and task. PM-approved timesheets become KPI evidence and the basis for labor cost (approved hours × internal hourly cost rate)." />
      <Tabs defaultValue="mine">
        <TabsList>
          <TabsTrigger value="mine">My timesheet</TabsTrigger>
          {isApprover && <TabsTrigger value="approve">Approval queue</TabsTrigger>}
          {(isFinance || isApprover) && <TabsTrigger value="all">All entries</TabsTrigger>}
        </TabsList>
        <TabsContent value="mine" className="mt-4">
          <MyWeek />
        </TabsContent>
        {isApprover && (
          <TabsContent value="approve" className="mt-4">
            <ApprovalQueue />
          </TabsContent>
        )}
        <TabsContent value="all" className="mt-4">
          <AllEntries />
        </TabsContent>
      </Tabs>
    </>
  )
}

function MyWeek() {
  const session = useWorkspace()
  const names = useNames()
  const invalidate = useInvalidate()
  const timesheets = useList('timesheets').data
  const members = useList('projectMembers').data
  const [week, setWeek] = useState(() => format(startOfWeek(parseISO(TODAY), { weekStartsOn: 1 }), 'yyyy-MM-dd'))
  const [extra, setExtra] = useState<string[]>([])
  const [addPid, setAddPid] = useState<string>()
  const days = Array.from({ length: 5 }, (_, i) => format(addDays(parseISO(week), i), 'yyyy-MM-dd'))
  const mine = timesheets.filter((t) => t.employeeId === session.employeeId && days.includes(t.date))
  const myProjects = members.filter((m) => m.employeeId === session.employeeId && m.allocation > 0 && m.endDate >= days[0]).map((m) => m.projectId)
  const rows = Array.from(new Set([...mine.map((t) => t.projectId), ...extra])).sort()
  const editable = (d: string) => !mine.some((t) => t.date === d && (t.status === 'Approved' || t.status === 'Submitted'))
  const weekStatus = mine.length === 0 ? 'Not started' : mine.every((t) => t.status === 'Approved') ? 'Approved' : mine.some((t) => t.status === 'Submitted') ? 'Submitted' : mine.some((t) => t.status === 'Rejected') ? 'Rejected' : 'Draft'

  const setHours = (projectId: string, date: string, hours: number) => {
    const ex = mine.find((t) => t.projectId === projectId && t.date === date)
    if (ex) {
      if (hours <= 0) db.remove('timesheets', ex.id)
      else db.update('timesheets', ex.id, { hours, status: 'Draft' })
    } else if (hours > 0) db.insert('timesheets', { employeeId: session.employeeId, projectId, date, hours, description: 'Project work', status: 'Draft' })
    invalidate()
  }
  const submit = () => {
    mine.filter((t) => t.status === 'Draft' || t.status === 'Rejected').forEach((t) => db.update('timesheets', t.id, { status: 'Submitted' }))
    toast.success('Week submitted to Project Manager')
    invalidate()
  }

  return (
    <Section
      title={`Week of ${formatDate(week)}`}
      description={`Status: ${weekStatus}`}
      actions={
        <div className="flex items-center gap-2">
          <Button size="icon-sm" variant="outline" aria-label="Previous week" onClick={() => setWeek(format(addDays(parseISO(week), -7), 'yyyy-MM-dd'))}>
            <ChevronLeft />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setWeek(format(startOfWeek(parseISO(TODAY), { weekStartsOn: 1 }), 'yyyy-MM-dd'))}>
            This week
          </Button>
          <Button size="icon-sm" variant="outline" aria-label="Next week" onClick={() => setWeek(format(addDays(parseISO(week), 7), 'yyyy-MM-dd'))}>
            <ChevronRight />
          </Button>
          <Button size="sm" onClick={submit} disabled={!mine.some((t) => t.status === 'Draft' || t.status === 'Rejected')}>
            <Send /> Submit week
          </Button>
        </div>
      }
    >
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead>Project</TableHead>
              {days.map((d) => (
                <TableHead key={d} className={`w-24 text-center ${d === TODAY ? 'text-primary' : ''}`}>
                  {formatDate(d, 'EEE d')}
                </TableHead>
              ))}
              <TableHead className="w-20 text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((pid) => (
              <TableRow key={pid}>
                <TableCell>
                  <div className="max-w-64 truncate font-medium">{names.project(pid)}</div>
                  <div className="text-xs text-muted-foreground">{names.projectCode(pid)}</div>
                </TableCell>
                {days.map((d) => {
                  const e = mine.find((t) => t.projectId === pid && t.date === d)
                  return (
                    <TableCell key={d} className="text-center">
                      {editable(d) ? (
                        <Input
                          key={`${pid}-${d}-${e?.hours ?? 0}`}
                          type="number"
                          step={0.5}
                          min={0}
                          max={12}
                          defaultValue={e?.hours ?? ''}
                          className="mx-auto h-8 w-16 text-center"
                          onBlur={(ev) => {
                            const v = Number(ev.target.value || 0)
                            if (v !== (e?.hours ?? 0)) setHours(pid, d, v)
                          }}
                        />
                      ) : (
                        <span className="text-sm tabular-nums">{e?.hours ?? '—'}</span>
                      )}
                    </TableCell>
                  )
                })}
                <TableCell className="text-right font-medium tabular-nums">{sum(mine.filter((t) => t.projectId === pid), (t) => t.hours)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total</TableCell>
              {days.map((d) => (
                <TableCell key={d} className="text-center tabular-nums">
                  {sum(mine.filter((t) => t.date === d), (t) => t.hours) || '—'}
                  <div className="text-[10px] font-normal">{mine.find((t) => t.date === d) && <StatusBadge status={mine.find((t) => t.date === d)!.status} />}</div>
                </TableCell>
              ))}
              <TableCell className="text-right tabular-nums">{sum(mine, (t) => t.hours)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Select value={addPid} onValueChange={setAddPid}>
          <SelectTrigger className="w-72">
            <SelectValue placeholder="Add a project row…" />
          </SelectTrigger>
          <SelectContent>
            {[...new Set([...myProjects, 'internal'])]
              .filter((p) => !rows.includes(p))
              .map((p) => (
                <SelectItem key={p} value={p}>
                  {names.project(p)}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" disabled={!addPid} onClick={() => { if (addPid) setExtra([...extra, addPid]); setAddPid(undefined) }}>
          <Plus /> Add row
        </Button>
      </div>
    </Section>
  )
}

function ApprovalQueue() {
  const session = useWorkspace()
  const names = useNames()
  const invalidate = useInvalidate()
  const timesheets = useList('timesheets').data
  const projects = useList('projects').data
  const employees = useList('employees').data
  const queue = timesheets.filter((t) => {
    if (t.status !== 'Submitted') return false
    if (session.role === 'Director') return true
    if (t.projectId === 'internal') return employees.find((e) => e.id === t.employeeId)?.managerId === session.employeeId
    return projects.find((p) => p.id === t.projectId)?.pmId === session.employeeId
  })
  const groups = Object.values(
    queue.reduce<Record<string, TimesheetEntry[]>>((acc, t) => {
      const k = `${t.employeeId}|${t.projectId}`
      ;(acc[k] ||= []).push(t)
      return acc
    }, {}),
  )
  const decide = (entries: TimesheetEntry[], status: 'Approved' | 'Rejected') => {
    entries.forEach((t) => db.update('timesheets', t.id, { status }))
    toast.success(`${entries.length} entries ${status.toLowerCase()}`)
    invalidate()
  }
  if (!groups.length) return <EmptyState title="No timesheets waiting for approval" />
  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => decide(queue, 'Approved')}>
          <Check /> Approve all ({queue.length})
        </Button>
      </div>
      {groups.map((g) => {
        const emp = employees.find((e) => e.id === g[0].employeeId)
        return (
          <Section
            key={`${g[0].employeeId}-${g[0].projectId}`}
            title={<Person name={emp?.name} sub={`${names.projectCode(g[0].projectId)} · ${names.project(g[0].projectId)}`} />}
            actions={
              <>
                <span className="text-sm font-semibold tabular-nums">{sum(g, (t) => t.hours)} h</span>
                <Button size="sm" onClick={() => decide(g, 'Approved')}><Check /> Approve</Button>
                <Button size="sm" variant="outline" onClick={() => decide(g, 'Rejected')}><X /> Reject</Button>
              </>
            }
          >
            <ul className="divide-y text-sm">
              {g.sort((a, b) => a.date.localeCompare(b.date)).map((t) => (
                <li key={t.id} className="flex justify-between gap-3 py-1.5">
                  <span className="text-muted-foreground">{formatDate(t.date, 'EEE d MMM')}</span>
                  <span className="flex-1 truncate">{t.description}</span>
                  <span className="tabular-nums">{t.hours} h</span>
                </li>
              ))}
            </ul>
          </Section>
        )
      })}
    </div>
  )
}

function AllEntries() {
  const names = useNames()
  const timesheets = useList('timesheets').data
  const employees = useList('employees').data
  const rate = (id: string) => employees.find((e) => e.id === id)?.hourlyCostRate ?? 0
  const cols: Columns<TimesheetEntry> = [
    { id: 'date', header: 'Date', accessorFn: (r) => r.date, cell: ({ getValue }) => formatDate(getValue()) },
    { id: 'employee', header: 'Employee', accessorFn: (r) => names.employee(r.employeeId) },
    { id: 'project', header: 'Project', accessorFn: (r) => names.projectCode(r.projectId) },
    { id: 'description', header: 'Work description', accessorFn: (r) => r.description, cell: ({ getValue }) => <span className="line-clamp-1 max-w-72">{getValue()}</span> },
    { id: 'hours', header: 'Hours', accessorFn: (r) => r.hours, ...right },
    { id: 'cost', header: 'Labor cost', accessorFn: (r) => (r.status === 'Approved' ? r.hours * rate(r.employeeId) : 0), ...right, cell: ({ getValue }) => (getValue() ? formatIDR(getValue()) : '—') },
    { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
  ]
  return <DataTable data={timesheets.slice().sort((a, b) => b.date.localeCompare(a.date))} columns={cols} filters={[{ id: 'employee', label: 'Employee' }, { id: 'project', label: 'Project' }, { id: 'status', label: 'Status' }]} pageSize={15} />
}
