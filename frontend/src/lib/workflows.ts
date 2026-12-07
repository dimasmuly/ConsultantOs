/**
 * Generic approval engine (PRD §10). One Approval record per submitted entity,
 * with ordered steps by role. Resolving the last step applies the effect on
 * the underlying entity (budget, expense, invoice, resource request, CR).
 */
import { nowISO } from './format'
import { db } from './mock/db'
import type { Approval, ApprovalEntity, ApprovalStep, Budget, WorkspaceRole, WorkspaceSettings } from './types'

export function expenseSteps(amount: number, outOfBudget: boolean, s?: WorkspaceSettings): ApprovalStep[] {
  const l1 = s?.expenseLevel1 ?? 2_000_000
  const l2 = s?.expenseLevel2 ?? 10_000_000
  if (outOfBudget)
    return [
      { role: 'Finance', label: 'Finance approval', status: 'Pending' },
      { role: 'Director', label: 'Director approval (out of budget)', status: 'Waiting' },
    ]
  const steps: ApprovalStep[] = [{ role: 'Project Manager', label: `PM approval (≤ ${l1 / 1e6} jt)`, status: 'Pending' }]
  if (amount > l1) steps.push({ role: 'Finance', label: `Finance approval (> ${l1 / 1e6} jt)`, status: 'Waiting' })
  if (amount > l2) steps.push({ role: 'Director', label: `Director approval (> ${l2 / 1e6} jt)`, status: 'Waiting' })
  return steps
}

export const STEPS: Record<Exclude<ApprovalEntity, 'expense' | 'timesheet'>, () => ApprovalStep[]> = {
  budget: () => [
    { role: 'Finance', label: 'Financial review', status: 'Pending' },
    { role: 'Director', label: 'Final approval', status: 'Waiting' },
  ],
  invoice: () => [
    { role: 'Project Manager', label: 'Verify milestone', status: 'Pending' },
    { role: 'Finance', label: 'Validate invoice', status: 'Waiting' },
    { role: 'Director', label: 'Approve invoice', status: 'Waiting' },
  ],
  resourceRequest: () => [
    { role: 'Department Head', label: 'Review availability', status: 'Pending' },
    { role: 'Director', label: 'Confirm assignment', status: 'Waiting' },
  ],
  changeRequest: () => [
    { role: 'Finance', label: 'Cost impact review', status: 'Pending' },
    { role: 'Director', label: 'Approve change', status: 'Waiting' },
  ],
}

export function submitApproval(input: Omit<Approval, 'id' | 'tenantId' | 'status' | 'requestedAt'>) {
  return db.insert('approvals', { ...input, status: 'Pending', requestedAt: nowISO() })
}

export function currentStep(a: Approval) {
  return a.steps.find((s) => s.status === 'Pending')
}

export function canAct(a: Approval, role: WorkspaceRole) {
  const step = currentStep(a)
  return a.status === 'Pending' && !!step && step.role === role
}

export function decide(a: Approval, decision: 'Approved' | 'Rejected', actor: string, note?: string) {
  const steps = a.steps.map((s) => ({ ...s }))
  const idx = steps.findIndex((s) => s.status === 'Pending')
  if (idx < 0) return
  steps[idx] = { ...steps[idx], status: decision, decidedBy: actor, decidedAt: nowISO(), note }
  let status: Approval['status'] = 'Pending'
  if (decision === 'Rejected') status = 'Rejected'
  else if (idx + 1 < steps.length) steps[idx + 1].status = 'Pending'
  else status = 'Approved'
  db.update('approvals', a.id, { steps, status })
  db.insert('auditLogs', { actor, action: `${decision} (${steps[idx].label})`, entity: a.title, at: nowISO() })
  if (status !== 'Pending') applyEffect(a, status, actor)
}

function applyEffect(a: Approval, status: 'Approved' | 'Rejected', actor: string) {
  const ok = status === 'Approved'
  switch (a.entityType) {
    case 'budget': {
      const b = db.get('budgets', a.entityId) as Budget | undefined
      if (!b) return
      if (ok) {
        for (const other of db.list('budgets').filter((x) => x.projectId === b.projectId && x.isActive && x.id !== b.id))
          db.update('budgets', other.id, { isActive: false, status: 'Superseded' })
        db.update('budgets', b.id, { status: 'Approved', isActive: true, approvedAt: nowISO().slice(0, 10) })
      } else db.update('budgets', b.id, { status: 'Rejected' })
      return
    }
    case 'expense':
      db.update('expenses', a.entityId, { status: ok ? 'Approved' : 'Rejected' })
      return
    case 'invoice':
      db.update('invoices', a.entityId, { status: ok ? 'Approved' : 'Draft' })
      return
    case 'resourceRequest': {
      const rr = db.get('resourceRequests', a.entityId)
      if (!rr) return
      db.update('resourceRequests', rr.id, { status: ok ? 'Approved' : 'Rejected' })
      if (ok && rr.candidateId)
        db.insert('projectMembers', { projectId: rr.projectId, employeeId: rr.candidateId, role: rr.role, allocation: rr.allocation, startDate: rr.startDate, endDate: rr.endDate })
      return
    }
    case 'changeRequest': {
      const cr = db.get('changeRequests', a.entityId)
      if (!cr) return
      db.update('changeRequests', cr.id, { status: ok ? 'Approved' : 'Rejected', history: [...cr.history, { at: nowISO().slice(0, 10), by: actor, action: status }] })
      return
    }
  }
}
