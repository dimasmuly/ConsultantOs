import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { EmptyState, PageHeader, Person, Section, StatCard, StatGrid, WorkflowSteps } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList, useMutations, useRecord } from '@/lib/api'
import { evaluationScore, ratingLabel } from '@/lib/calc'
import { formatIDRCompact, formatNumber } from '@/lib/format'
import { useNames } from '@/lib/lookups'
import { useWorkspace } from '@/lib/session'
import type { EvaluationItem, EvaluationStatus } from '@/lib/types'

export const Route = createFileRoute('/app/people/evaluations/$evaluationId')({ component: EvaluationForm })

const FLOW = ['HR opens period', 'Employee submits', 'Manager review', 'PM feedback', 'HR validation', 'Published', 'Employee views']
const STAGE: Record<EvaluationStatus, number> = { 'Not Started': 1, Submitted: 2, 'Manager Reviewed': 4, 'HR Validated': 5, Published: 6 }
const SCORES = ['1', '1.5', '2', '2.5', '3', '3.5', '4', '4.5', '5']

function EvaluationForm() {
  const { evaluationId } = Route.useParams()
  const session = useWorkspace()
  const names = useNames()
  const { data: ev } = useRecord('evaluations', evaluationId)
  const employees = useList('employees').data
  const kpis = useList('kpiDefinitions').data
  const periods = useList('evaluationPeriods').data
  const projects = useList('projects').data
  const members = useList('projectMembers').data
  const m = useMutations('evaluations')
  const [items, setItems] = useState<EvaluationItem[]>([])
  const [note, setNote] = useState('')
  const [fb, setFb] = useState({ projectId: '', rating: '4', notes: '' })

  useEffect(() => {
    if (ev) {
      setItems(ev.items)
      setNote(ev.managerNote ?? '')
    }
  }, [ev])

  if (!ev) return <EmptyState title="Evaluation not found" />
  const employee = employees.find((e) => e.id === ev.employeeId)
  const period = periods.find((p) => p.id === ev.periodId)
  const isSelf = session.employeeId === ev.employeeId
  const isManager = session.employeeId === ev.evaluatorId || session.role === 'Director'
  const isHR = session.role === 'HR'
  const isPM = session.role === 'Project Manager' || projects.some((p) => p.pmId === session.employeeId)
  const periodOpen = period?.status !== 'Published'

  const canSelf = isSelf && ev.status === 'Not Started' && periodOpen
  const canReview = isManager && !isSelf && ev.status === 'Submitted'
  const canValidate = isHR && ev.status === 'Manager Reviewed'
  const canPublish = isHR && ev.status === 'HR Validated'
  const myProjects = projects.filter((p) => p.pmId === session.employeeId && members.some((mm) => mm.projectId === p.id && mm.employeeId === ev.employeeId))
  const canFeedback = isPM && !isSelf && myProjects.length > 0 && ev.status !== 'Published'

  const setItem = (i: number, patch: Partial<EvaluationItem>) => setItems((prev) => prev.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const draftScore = evaluationScore({ ...ev, items })
  const visibleToEmployee = ev.status === 'Published' || !isSelf

  const fmt = (unit: string | undefined, v: number | undefined) => (v === undefined ? '—' : unit === 'IDR' ? formatIDRCompact(v) : `${formatNumber(v, 1)}${unit === '%' ? '%' : ''}`)

  return (
    <>
      <PageHeader
        back={{ to: '/app/people/evaluations', label: 'Performance Evaluation' }}
        title={<Person name={employee?.name} sub={`${names.position(employee?.positionId)} · ${period?.name}`} size="md" />}
        meta={<StatusBadge status={ev.status} />}
        actions={
          <>
            {canSelf && (
              <Button onClick={() => m.update(ev.id, { items, status: 'Submitted' }, 'Submitted to your manager')}>
                <Send /> Submit to manager
              </Button>
            )}
            {canReview && (
              <Button disabled={items.some((i) => i.managerScore === undefined)} onClick={() => m.update(ev.id, { items, managerNote: note, status: 'Manager Reviewed', finalScore: evaluationScore({ ...ev, items }) }, 'Review completed')}>
                Complete review
              </Button>
            )}
            {canValidate && <Button onClick={() => m.update(ev.id, { status: 'HR Validated' }, 'Validated by HR')}>Validate process</Button>}
            {canPublish && <Button onClick={() => m.update(ev.id, { status: 'Published' }, 'Result published')}>Publish result</Button>}
          </>
        }
      />
      <div className="mb-4 overflow-x-auto">
        <WorkflowSteps steps={FLOW} current={STAGE[ev.status]} />
      </div>
      <StatGrid cols={4}>
        <StatCard label="Self score" value={evaluationScore({ ...ev, items }, 'self')?.toFixed(2) ?? '—'} />
        <StatCard label="Manager score" value={visibleToEmployee ? (draftScore?.toFixed(2) ?? '—') : 'Hidden until published'} />
        <StatCard label="Rating" value={visibleToEmployee ? ratingLabel(draftScore) : '—'} />
        <StatCard label="Direct manager" value={<span className="text-base">{names.employee(ev.evaluatorId)}</span>} hint="Functional reporting" />
      </StatGrid>

      <Section title="KPI achievements" description="Weights and targets come from the position KPI configuration" className="mt-4">
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>KPI</TableHead>
                <TableHead className="text-right">Weight</TableHead>
                <TableHead className="text-right">Target</TableHead>
                <TableHead className="text-right">Actual</TableHead>
                <TableHead>Evidence</TableHead>
                <TableHead className="text-right">Self</TableHead>
                <TableHead className="text-right">Manager</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((it, i) => {
                const k = kpis.find((x) => x.id === it.kpiId)
                return (
                  <TableRow key={it.kpiId}>
                    <TableCell>
                      <div className="font-medium">{k?.name}</div>
                      <div className="text-xs text-muted-foreground">{k?.source} · {k?.direction}</div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{it.weight}%</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(k?.unit, it.target)}</TableCell>
                    <TableCell className="text-right">
                      {canSelf ? <Input type="number" className="ml-auto h-8 w-28 text-right" value={it.actual ?? ''} onChange={(e) => setItem(i, { actual: e.target.value === '' ? undefined : Number(e.target.value) })} /> : <span className="tabular-nums">{fmt(k?.unit, it.actual)}</span>}
                    </TableCell>
                    <TableCell className="min-w-48">
                      {canSelf ? <Input className="h-8" placeholder="Link / note" value={it.evidence ?? ''} onChange={(e) => setItem(i, { evidence: e.target.value })} /> : <span className="text-xs text-muted-foreground">{it.evidence ?? '—'}</span>}
                    </TableCell>
                    <TableCell className="text-right">
                      {canSelf ? <ScoreSelect value={it.selfScore} onChange={(v) => setItem(i, { selfScore: v })} /> : <span className="tabular-nums">{it.selfScore ?? '—'}</span>}
                    </TableCell>
                    <TableCell className="text-right">
                      {canReview ? <ScoreSelect value={it.managerScore} onChange={(v) => setItem(i, { managerScore: v })} /> : <span className="font-semibold tabular-nums">{visibleToEmployee ? (it.managerScore ?? '—') : '—'}</span>}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
        {(canReview || ev.managerNote) && visibleToEmployee && (
          <div className="mt-4">
            <h4 className="mb-1.5 text-xs font-semibold text-muted-foreground">Manager note</h4>
            {canReview ? <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Strengths, improvement areas, development plan" /> : <p className="rounded-md bg-muted px-3 py-2 text-sm">{ev.managerNote}</p>}
          </div>
        )}
      </Section>

      <Section title="Project feedback" description="Project Managers provide evidence & feedback on project contribution to the functional manager" className="mt-4">
        {ev.projectFeedback.length === 0 && <p className="text-sm text-muted-foreground">No project feedback yet.</p>}
        <ul className="flex flex-col gap-3">
          {ev.projectFeedback.map((f, i) => (
            <li key={i} className="rounded-lg border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{names.project(f.projectId)}</span>
                <span className="text-xs text-muted-foreground">
                  by {names.employee(f.pmId)} · rating <span className="font-semibold text-foreground">{f.rating}</span>/5
                </span>
              </div>
              <p className="mt-1 text-muted-foreground">{f.notes}</p>
            </li>
          ))}
        </ul>
        {canFeedback && (
          <div className="mt-4 grid gap-2 rounded-lg border border-dashed p-3 sm:grid-cols-[1fr_120px]">
            <Select value={fb.projectId} onValueChange={(v) => setFb({ ...fb, projectId: v })}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select project" />
              </SelectTrigger>
              <SelectContent>
                {myProjects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <ScoreSelect value={Number(fb.rating)} onChange={(v) => setFb({ ...fb, rating: String(v) })} />
            <Textarea className="sm:col-span-2" placeholder="Contribution, quality, collaboration…" value={fb.notes} onChange={(e) => setFb({ ...fb, notes: e.target.value })} />
            <Button
              className="sm:col-span-2 sm:justify-self-end"
              disabled={!fb.projectId || !fb.notes}
              onClick={() => {
                m.update(ev.id, { projectFeedback: [...ev.projectFeedback, { projectId: fb.projectId, pmId: session.employeeId, rating: Number(fb.rating), notes: fb.notes }] }, 'Project feedback added')
                setFb({ projectId: '', rating: '4', notes: '' })
              }}
            >
              Add project feedback
            </Button>
          </div>
        )}
      </Section>
    </>
  )
}

function ScoreSelect({ value, onChange }: { value?: number; onChange: (v: number) => void }) {
  return (
    <Select value={value !== undefined ? String(value) : undefined} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger size="sm" className="ml-auto w-20">
        <SelectValue placeholder="—" />
      </SelectTrigger>
      <SelectContent>
        {SCORES.map((s) => (
          <SelectItem key={s} value={s}>
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
