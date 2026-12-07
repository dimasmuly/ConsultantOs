/**
 * Workspace provisioning — everything a new customer workspace needs, driven by data:
 * the chosen industry template sets menus, terminology and initial master data, and the
 * first Workspace Admin account is created from the tenant's administrator contact.
 * No code changes are needed to onboard a new customer or a new industry.
 */
import { TODAY, nowISO } from '@/lib/format'
import { db } from '@/lib/mock/db'
import type { WorkspaceSettings } from '@/lib/types'

/** Best-guess template from the customer's industry text (provider can change it). */
export function guessTemplateId(industry: string | undefined) {
  const s = (industry ?? '').toLowerCase()
  if (/property|properti|real estate|perumahan|housing|developer/.test(s)) return 'tpl-property'
  if (/construct|kontraktor|contractor|konstruksi|civil|sipil/.test(s)) return 'tpl-contractor'
  if (/consult|konsult|advisory|engineering|mining|environment|research|audit/.test(s)) return 'tpl-consulting'
  return 'tpl-general'
}

function codeFor(name: string, taken: Set<string>) {
  if (/^labou?r/i.test(name)) return uniq('LAB', taken)
  const letters = name
    .replace(/[^A-Za-z ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  return uniq((letters.length >= 2 ? letters : name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()).slice(0, 4) || 'CAT', taken)
}
function uniq(code: string, taken: Set<string>) {
  let c = code
  let i = 2
  while (taken.has(c)) c = `${code}${i++}`
  taken.add(c)
  return c
}

/** Fields that inherit from the template while undefined. Applying a template clears them. */
const TEMPLATE_FIELDS: (keyof WorkspaceSettings)[] = ['disabledFeatures', 'lifecycle', 'projectCategories', 'teamRoles', 'projectLocation', 'projectUnits']

/**
 * Apply an industry template to a workspace: menus and terminology reset to the template,
 * missing cost categories and departments are added. Existing business data is untouched.
 */
export function applyTemplate(tenantId: string, templateId: string, actor = 'System') {
  const tpl = db.listAll('industryTemplates').find((t) => t.id === templateId)
  const tenant = db.listAll('tenants').find((t) => t.id === tenantId)
  if (!tpl || !tenant) return
  const customer = db.listAll('saasCustomers').find((c) => c.id === tenant.customerId)
  const reset = Object.fromEntries(TEMPLATE_FIELDS.map((k) => [k, undefined])) as Partial<WorkspaceSettings>
  const existing = db.listAll('workspaceSettings').find((s) => s.tenantId === tenantId)
  if (existing) db.update('workspaceSettings', existing.id, { ...reset, templateId, vertical: undefined })
  else
    db.insert('workspaceSettings', {
      tenantId,
      templateId,
      companyName: tenant.name,
      legalName: customer?.legalName ?? tenant.name,
      industry: customer?.industry ?? tpl.name,
      address: customer?.address ?? '',
      npwp: '',
      currency: 'IDR',
      timezone: 'Asia/Jakarta (WIB)',
      fiscalYearStart: 'January',
      evaluationCycle: 'Monthly',
      allocationAvailableMax: 79,
      allocationOptimalMax: 100,
      expenseLevel1: 5_000_000,
      expenseLevel2: 50_000_000,
      overheadMethod: 'Working Hours',
      revenueRecognition: 'Milestone',
      timesheetPolicy: 'Weekly submission every Friday; approval by the Project Manager.',
      defaultTaxRate: 11,
    })

  const cats = db.listAll('costCategories').filter((c) => c.tenantId === tenantId)
  const catCodes = new Set(cats.map((c) => c.code))
  for (const name of tpl.costCategories)
    if (!cats.some((c) => c.name.toLowerCase() === name.toLowerCase())) db.insert('costCategories', { tenantId, code: codeFor(name, catCodes), name, description: '' })

  const depts = db.listAll('departments').filter((d) => d.tenantId === tenantId)
  const deptCodes = new Set(depts.map((d) => d.code))
  for (const name of tpl.departments)
    if (!depts.some((d) => d.name.toLowerCase() === name.toLowerCase())) db.insert('departments', { tenantId, name, code: codeFor(name, deptCodes), function: '' })

  db.insert('auditLogs', { tenantId, actor, action: `Applied industry template "${tpl.name}"`, entity: 'Workspace configuration', at: nowISO() })
}

/** First login account: the tenant's administrator becomes Workspace Admin (+ Director) of an empty workspace. */
export function ensureWorkspaceAdmin(tenantId: string) {
  if (db.listAll('workspaceUsers').some((u) => u.tenantId === tenantId)) return
  const tenant = db.listAll('tenants').find((t) => t.id === tenantId)
  if (!tenant) return
  const dept = db.listAll('departments').find((d) => d.tenantId === tenantId) ?? db.insert('departments', { tenantId, name: 'Management', code: 'MGT', function: '' })
  const pos = db.insert('positions', {
    tenantId,
    title: 'Workspace Administrator',
    departmentId: dept.id,
    level: 'Manager',
    purpose: 'Sets up and administers the company workspace.',
    responsibilities: ['Configure modules, terminology and business policies', 'Invite users and assign roles', 'Maintain organization master data'],
    authorities: ['Manage workspace settings and user access'],
    competencyIds: [],
    relations: 'Directors, HR, Finance',
  })
  const emp = db.insert('employees', {
    tenantId,
    employeeNo: 'EMP-0001',
    name: tenant.adminName,
    email: tenant.adminEmail,
    phone: '',
    departmentId: dept.id,
    positionId: pos.id,
    joinDate: TODAY,
    employmentType: 'Permanent',
    status: 'Active',
    hourlyCostRate: 0,
  })
  db.insert('workspaceUsers', { tenantId, employeeId: emp.id, name: tenant.adminName, email: tenant.adminEmail, roles: ['Workspace Admin', 'Director'], status: 'Active', lastActive: TODAY })
}

/** Provision a workspace: template configuration + first admin account. */
export function provisionWorkspace(tenantId: string, templateId: string, actor = 'System') {
  applyTemplate(tenantId, templateId, actor)
  ensureWorkspaceAdmin(tenantId)
}
