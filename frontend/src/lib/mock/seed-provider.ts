import { addDays, addMonths, format, parseISO } from 'date-fns'
import { TODAY } from '../format'
import type {
  CustomerHealth,
  MarketingSpend,
  Onboarding,
  Plan,
  PlatformUser,
  SaasCustomer,
  SaasInvoice,
  SaasModule,
  SaasOpportunity,
  SaasPayment,
  Subscription,
  SubscriptionEvent,
  SupportTicket,
  Tenant,
} from '../types'

const d = (date: Date) => format(date, 'yyyy-MM-dd')

export const ONBOARDING_STEPS: { key: string; label: string }[] = [
  { key: 'register', label: 'Company registered / purchased a plan' },
  { key: 'verify', label: 'Customer information verified' },
  { key: 'subscription', label: 'Subscription confirmed' },
  { key: 'workspace', label: 'Company workspace activated' },
  { key: 'admin', label: 'Workspace Administrator assigned' },
  { key: 'org', label: 'Organization structure prepared' },
  { key: 'employees', label: 'Employee data imported' },
  { key: 'config', label: 'Modules & business policies configured' },
  { key: 'training', label: 'User training (if needed)' },
  { key: 'golive', label: 'Company starts using ConsultingOS' },
]

export const saasModules: SaasModule[] = [
  { id: 'm-people', code: 'people_basic', name: 'Basic People Management', domain: 'People' },
  { id: 'm-kpi', code: 'kpi_basic', name: 'Basic KPI', domain: 'People' },
  { id: 'm-project', code: 'project_basic', name: 'Basic Project Management', domain: 'Project' },
  { id: 'm-overview', code: 'business_overview', name: 'Basic Business Overview', domain: 'Business' },
  { id: 'm-kpi-adv', code: 'kpi_advanced', name: 'Advanced KPI', domain: 'People' },
  { id: 'm-eval', code: 'performance_evaluation', name: 'Performance Evaluation', domain: 'People' },
  { id: 'm-resource', code: 'resource_planning', name: 'Resource Planning', domain: 'Project' },
  { id: 'm-finance', code: 'financial_management', name: 'Financial Management', domain: 'Business' },
  { id: 'm-profit', code: 'project_profitability', name: 'Project Profitability', domain: 'Business' },
  { id: 'm-report', code: 'advanced_reporting', name: 'Advanced Reporting', domain: 'Business' },
  { id: 'm-approval', code: 'advanced_approval', name: 'Advanced Approval Workflow', domain: 'Platform' },
  { id: 'm-custom', code: 'custom_process', name: 'Custom Business Processes', domain: 'Platform' },
  { id: 'm-ent-config', code: 'enterprise_config', name: 'Enterprise Configuration', domain: 'Platform' },
  { id: 'm-dedicated-cs', code: 'dedicated_cs', name: 'Dedicated Customer Success', domain: 'Platform' },
  { id: 'm-premium', code: 'premium_support', name: 'Premium Support', domain: 'Platform' },
]

const BASIC = ['m-people', 'm-kpi', 'm-project', 'm-overview']
const PRO = [...BASIC, 'm-kpi-adv', 'm-eval', 'm-resource', 'm-finance', 'm-profit', 'm-report']
const ENT = saasModules.map((m) => m.id)

export const plans: Plan[] = [
  {
    id: 'pl-starter',
    code: 'STARTER',
    name: 'Starter',
    target: 'Small consulting firms that need the basics',
    monthlyPrice: 999_000,
    annualPrice: 9_990_000,
    userLimit: 15,
    moduleIds: BASIC,
    active: true,
  },
  {
    id: 'pl-pro',
    code: 'PROFESSIONAL',
    name: 'Professional',
    target: 'Growing consulting firms with several active projects',
    monthlyPrice: 2_990_000,
    annualPrice: 29_900_000,
    userLimit: 50,
    moduleIds: PRO,
    active: true,
  },
  {
    id: 'pl-ent',
    code: 'ENTERPRISE',
    name: 'Enterprise',
    target: 'Consulting firms with complex structures and processes',
    monthlyPrice: 7_500_000,
    annualPrice: 75_000_000,
    userLimit: 150,
    moduleIds: ENT,
    active: true,
  },
  {
    id: 'pl-custom',
    code: 'CUSTOM',
    name: 'Custom',
    target: 'Negotiated, based on needs',
    monthlyPrice: 0,
    annualPrice: 0,
    userLimit: 0,
    moduleIds: ENT,
    active: true,
    isCustom: true,
  },
]

type CustSeed = [
  id: string,
  name: string,
  industry: string,
  size: string,
  status: SaasCustomer['status'],
  plan: string | null,
  cycle: 'Monthly' | 'Annual',
  start: string | null,
  source: string,
  am: string,
  users: number,
  end?: string,
]

const customerSeeds: CustSeed[] = [
  ['cu1', 'PT Alpha Consulting', 'Mining Consulting', '11–30', 'Active', 'pl-pro', 'Monthly', '2026-01-15', 'Internal Pilot', 'Rafi Hakim', 18],
  ['cu2', 'PT Beta Engineering Consulting', 'Engineering Consulting', '31–50', 'Active', 'pl-pro', 'Annual', '2026-02-01', 'Professional Networking', 'Rafi Hakim', 41],
  ['cu3', 'PT Gamma Mining Advisory', 'Mining Consulting', '51–100', 'Active', 'pl-ent', 'Annual', '2026-03-01', 'Direct B2B Sales', 'Intan Permata', 88],
  ['cu4', 'PT Delta Enviro Solusi', 'Environmental Consulting', '11–30', 'Active', 'pl-starter', 'Monthly', '2026-03-10', 'Website and Inbound Leads', 'Intan Permata', 12],
  ['cu5', 'PT Epsilon Advisory Group', 'Business & Financial Advisory', '31–50', 'Active', 'pl-pro', 'Monthly', '2026-04-05', 'Referral Programs', 'Rafi Hakim', 37],
  ['cu6', 'PT Zeta Geoteknik Indonesia', 'Engineering Consulting', '11–30', 'Active', 'pl-starter', 'Monthly', '2026-04-20', 'Industry Events', 'Intan Permata', 14],
  ['cu7', 'CV Eta Konsultan Mandiri', 'Management Consulting', '1–10', 'Active', 'pl-starter', 'Monthly', '2026-05-02', 'Content Marketing', 'Rafi Hakim', 8],
  ['cu8', 'PT Theta Strategi Bisnis', 'Management Consulting', '31–50', 'Active', 'pl-pro', 'Monthly', '2026-05-18', 'Product Demonstrations', 'Intan Permata', 33],
  ['cu9', 'PT Iota Tambang Konsultindo', 'Mining Consulting', '51–100', 'Active', 'pl-ent', 'Monthly', '2026-06-01', 'Consulting Industry Communities', 'Rafi Hakim', 96],
  ['cu10', 'PT Kappa Riset & Advisory', 'Research & Advisory', '11–30', 'Past Due', 'pl-starter', 'Monthly', '2026-06-15', 'Website and Inbound Leads', 'Intan Permata', 11],
  ['cu11', 'PT Lambda Engineering Services', 'Engineering Consulting', '31–50', 'Active', 'pl-pro', 'Annual', '2026-07-01', 'Business Partnerships', 'Rafi Hakim', 44],
  ['cu12', 'PT Mu Hydro Consulting', 'Environmental Consulting', '11–30', 'Active', 'pl-starter', 'Monthly', '2026-07-20', 'Referral Programs', 'Intan Permata', 13],
  ['cu13', 'PT Nu Financial Advisory', 'Business & Financial Advisory', '11–30', 'Suspended', 'pl-starter', 'Monthly', '2026-05-01', 'Direct B2B Sales', 'Rafi Hakim', 9],
  ['cu14', 'PT Xi Konsultan Lingkungan', 'Environmental Consulting', '11–30', 'Cancelled', 'pl-starter', 'Monthly', '2026-02-10', 'Content Marketing', 'Intan Permata', 0, '2026-08-31'],
  ['cu15', 'PT Omicron Technical Advisory', 'Technical Advisory', '31–50', 'Trial', 'pl-pro', 'Monthly', '2026-11-10', 'Product Demonstrations', 'Rafi Hakim', 22],
  ['cu16', 'PT Pi Project Solutions', 'Project-Based Consulting', '11–30', 'Trial', 'pl-starter', 'Monthly', '2026-11-18', 'Website and Inbound Leads', 'Intan Permata', 6],
  ['cu17', 'PT Rho Management Partners', 'Management Consulting', '51–100', 'Registered', null, 'Monthly', null, 'Website and Inbound Leads', 'Rafi Hakim', 0],
  ['cu18', 'PT Sigma Geo Survey', 'Mining Consulting', '11–30', 'Prospect', null, 'Monthly', null, 'Industry Events', 'Intan Permata', 0],
  ['cu19', 'PT Tau Enterprise Advisory', 'Business & Financial Advisory', '51–100', 'Active', 'pl-ent', 'Annual', '2026-09-01', 'Direct B2B Sales', 'Rafi Hakim', 112],
  ['cu20', 'PT Upsilon Konsultan Teknik', 'Engineering Consulting', '31–50', 'Active', 'pl-pro', 'Monthly', '2026-08-12', 'Business Partnerships', 'Intan Permata', 29],
  ['cu21', 'PT Griya Asri Properti', 'Property Development', '11–30', 'Active', 'pl-pro', 'Monthly', '2026-11-02', 'Direct B2B Sales', 'Rafi Hakim', 18],
]

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/^(pt|cv)\s+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

const contactNames = [
  'Bambang Hartono', 'Siti Rahmawati', 'Eko Wibowo', 'Lestari Handayani', 'Joko Susilo',
  'Ratna Sari', 'Hadi Kurniawan', 'Wulan Dari', 'Arif Budiman', 'Fitri Yanti',
  'Gunawan Saputra', 'Novi Andriani', 'Irwan Setiadi', 'Yanti Susanti', 'Rudi Hartanto',
  'Mega Puspita', 'Teguh Prakoso', 'Anita Wijaya', 'Dedi Supriadi', 'Kartika Dewi',
  'Hendro Wibisono',
]

export const saasCustomers: SaasCustomer[] = customerSeeds.map((c, i) => ({
  id: c[0],
  companyName: c[1],
  legalName: c[1],
  industry: c[2],
  companySize: c[3],
  address: ['Jakarta Selatan', 'Bandung', 'Balikpapan', 'Surabaya', 'Jakarta Pusat', 'Samarinda', 'Yogyakarta', 'Makassar'][i % 8] + ', Indonesia',
  primaryContact: contactNames[i],
  email: `${contactNames[i].split(' ')[0].toLowerCase()}@${slug(c[1])}.co.id`,
  phone: `+62 81${(2 + (i % 7)).toString()} ${1000 + i * 37}-${4000 + i * 91}`,
  acquisitionSource: c[8],
  accountManager: c[9],
  status: c[4],
  registeredAt: c[7] ? d(addDays(parseISO(c[7]), -14)) : `2026-11-${String(5 + i).padStart(2, '0')}`,
  verified: c[4] !== 'Prospect' && c[4] !== 'Registered',
}))

export const tenants: Tenant[] = customerSeeds
  .filter((c) => c[5] && c[7])
  .map((c) => ({
    id: c[0] === 'cu1' ? 't1' : `t-${c[0]}`,
    customerId: c[0],
    name: c[1],
    slug: slug(c[1]),
    adminName: c[0] === 'cu1' ? 'Fajar Nugroho' : c[0] === 'cu21' ? 'Sinta Larasati' : contactNames[Number(c[0].slice(2)) - 1],
    adminEmail: c[0] === 'cu1' ? 'fajar@alpha-consulting.co.id' : c[0] === 'cu21' ? 'sinta@griya-asri.co.id' : `admin@${slug(c[1])}.co.id`,
    planId: c[5]!,
    activeUsers: c[10],
    enabledModuleIds: plans.find((p) => p.id === c[5])!.moduleIds,
    activatedAt: c[7]!,
    status:
      c[4] === 'Suspended' ? 'Suspended' : c[4] === 'Cancelled' ? 'Deactivated' : 'Active',
    dataRegion: 'ap-southeast-3 (Jakarta)',
  }))

function priceFor(planId: string, cycle: 'Monthly' | 'Annual') {
  const p = plans.find((x) => x.id === planId)!
  return cycle === 'Monthly' ? p.monthlyPrice : p.annualPrice
}

export const subscriptions: Subscription[] = customerSeeds
  .filter((c) => c[5] && c[7])
  .map((c) => {
    const start = parseISO(c[7]!)
    const cycle = c[6]
    let renewal = start
    while (d(renewal) <= TODAY) renewal = cycle === 'Monthly' ? addMonths(renewal, 1) : addMonths(renewal, 12)
    const status: Subscription['status'] =
      c[4] === 'Trial' ? 'Trial' : c[4] === 'Past Due' ? 'Past Due' : c[4] === 'Suspended' ? 'Suspended' : c[4] === 'Cancelled' ? 'Cancelled' : 'Active'
    const discount = c[0] === 'cu1' ? 20 : c[0] === 'cu3' ? 10 : 0
    return {
      id: `sub-${c[0]}`,
      customerId: c[0],
      tenantId: c[0] === 'cu1' ? 't1' : `t-${c[0]}`,
      planId: c[5]!,
      billingCycle: cycle,
      startDate: c[7]!,
      renewalDate: status === 'Cancelled' ? c[11]! : d(renewal),
      endDate: c[11],
      amount: priceFor(c[5]!, cycle),
      discount,
      status,
      paymentStatus:
        status === 'Trial' ? 'N/A' : status === 'Past Due' || status === 'Suspended' ? 'Overdue' : status === 'Cancelled' ? 'N/A' : 'Paid',
      trialEndsAt: status === 'Trial' ? d(addDays(start, 14)) : undefined,
    }
  })

export const subscriptionEvents: SubscriptionEvent[] = [
  ...subscriptions.map((s) => ({
    id: `se-${s.id}`,
    subscriptionId: s.id,
    customerId: s.customerId,
    type: (s.status === 'Trial' ? 'Trial Started' : 'Activated') as SubscriptionEvent['type'],
    toPlanId: s.id === 'sub-cu8' ? 'pl-starter' : s.id === 'sub-cu9' ? 'pl-pro' : s.planId,
    date: s.startDate,
  })),
  { id: 'se-up-cu8', subscriptionId: 'sub-cu8', customerId: 'cu8', type: 'Upgrade', fromPlanId: 'pl-starter', toPlanId: 'pl-pro', date: '2026-09-01', note: 'Needed financial management & profitability' },
  { id: 'se-up-cu9', subscriptionId: 'sub-cu9', customerId: 'cu9', type: 'Upgrade', fromPlanId: 'pl-pro', toPlanId: 'pl-ent', date: '2026-10-01', note: 'Expanded to 96 users, approval workflow' },
  { id: 'se-ren-cu2', subscriptionId: 'sub-cu2', customerId: 'cu2', type: 'Renewal', toPlanId: 'pl-pro', date: '2026-02-01', note: 'Annual contract signed' },
  { id: 'se-sus-cu13', subscriptionId: 'sub-cu13', customerId: 'cu13', type: 'Suspension', toPlanId: 'pl-starter', date: '2026-10-15', note: 'Two invoices overdue > 30 days' },
  { id: 'se-can-cu14', subscriptionId: 'sub-cu14', customerId: 'cu14', type: 'Cancellation', toPlanId: 'pl-starter', date: '2026-08-31', note: 'Moved to in-house spreadsheet; budget cut' },
]

/* ── SaaS invoices & payments ── */
const overdueCustomers = new Set(['cu10', 'cu13'])
export const saasInvoices: SaasInvoice[] = []
export const saasPayments: SaasPayment[] = []
let invSeq = 1

for (const s of subscriptions) {
  if (s.status === 'Trial') continue
  const start = parseISO(s.startDate)
  const months = s.billingCycle === 'Monthly' ? 1 : 12
  for (let issue = start; d(issue) <= TODAY; issue = addMonths(issue, months)) {
    if (s.endDate && d(issue) > s.endDate) break
    if (s.customerId === 'cu13' && d(issue) > '2026-10-15') break
    // plan at time of issue (respect upgrades)
    let planId = s.planId
    if (s.id === 'sub-cu8' && d(issue) < '2026-09-01') planId = 'pl-starter'
    if (s.id === 'sub-cu9' && d(issue) < '2026-10-01') planId = 'pl-pro'
    const amount = priceFor(planId, s.billingCycle)
    const discount = Math.round((amount * s.discount) / 100)
    const tax = Math.round((amount - discount) * 0.11)
    const due = addDays(issue, 14)
    const isRecentOverdue = overdueCustomers.has(s.customerId) && d(issue) >= '2026-09-01'
    const notYetDue = d(due) > TODAY
    const status: SaasInvoice['status'] = isRecentOverdue ? 'Overdue' : notYetDue && ['cu7', 'cu12', 'cu20'].includes(s.customerId) ? 'Issued' : 'Paid'
    const id = `si-${invSeq}`
    saasInvoices.push({
      id,
      number: `COS-INV-${format(issue, 'yyMM')}-${String(invSeq).padStart(4, '0')}`,
      customerId: s.customerId,
      subscriptionId: s.id,
      type: d(issue) === s.startDate ? 'Subscription' : 'Renewal',
      description: `${plans.find((p) => p.id === planId)!.name} plan — ${s.billingCycle.toLowerCase()} subscription`,
      period: `${format(issue, 'd MMM yyyy')} – ${format(addDays(addMonths(issue, months), -1), 'd MMM yyyy')}`,
      issueDate: d(issue),
      dueDate: d(due),
      amount,
      discount,
      tax,
      status,
    })
    if (status === 'Paid') {
      saasPayments.push({
        id: `sp-${invSeq}`,
        invoiceId: id,
        customerId: s.customerId,
        date: d(addDays(issue, 3 + (invSeq % 8))),
        amount: amount - discount + tax,
        method: invSeq % 3 === 0 ? 'Virtual Account' : invSeq % 3 === 1 ? 'Bank Transfer' : 'Credit Card',
        reference: `XND-${(830000 + invSeq * 7919).toString(36).toUpperCase()}`,
        status: 'Confirmed',
      })
    }
    invSeq++
  }
}

const serviceInvoices: [string, string, number, string, SaasInvoice['status']][] = [
  ['cu3', 'Implementation Services & Data Migration', 25_000_000, '2026-03-05', 'Paid'],
  ['cu9', 'KPI Framework Setup', 15_000_000, '2026-06-10', 'Paid'],
  ['cu1', 'On-site Training (2 days)', 8_000_000, '2026-02-02', 'Paid'],
  ['cu19', 'Business Process Configuration', 30_000_000, '2026-09-08', 'Paid'],
  ['cu19', 'Custom Reports (Board pack)', 12_500_000, '2026-11-12', 'Issued'],
]
for (const [cust, desc, amount, date, status] of serviceInvoices) {
  const id = `si-${invSeq}`
  saasInvoices.push({
    id,
    number: `COS-SRV-${date.slice(2, 4)}${date.slice(5, 7)}-${String(invSeq).padStart(4, '0')}`,
    customerId: cust,
    type: 'Additional Service',
    description: desc,
    period: formatPeriod(date),
    issueDate: date,
    dueDate: d(addDays(parseISO(date), 30)),
    amount,
    discount: 0,
    tax: Math.round(amount * 0.11),
    status,
  })
  if (status === 'Paid')
    saasPayments.push({
      id: `sp-${invSeq}`,
      invoiceId: id,
      customerId: cust,
      date: d(addDays(parseISO(date), 12)),
      amount: Math.round(amount * 1.11),
      method: 'Bank Transfer',
      reference: `TRF-${(91000 + invSeq * 313).toString()}`,
      status: 'Confirmed',
    })
  invSeq++
}

function formatPeriod(date: string) {
  return format(parseISO(date), 'MMM yyyy')
}

/* ── Sales pipeline (selling ConsultingOS) ── */
export const saasOpportunities: SaasOpportunity[] = [
  { id: 'op1', company: 'PT Sigma Geo Survey', contactPerson: 'Hendro Gunawan', industry: 'Mining Consulting', companySize: '11–30', businessNeeds: 'KPI for field geologists, project costing', planId: 'pl-pro', estimatedValue: 35_880_000, salesOwner: 'Rafi Hakim', stage: 'Discovery Meeting', expectedClose: '2026-12-20', nextAction: 'Schedule demo with Director & Finance', notes: 'Met at Indonesian Mining Expo', source: 'Industry Events' },
  { id: 'op2', company: 'PT Rho Management Partners', contactPerson: 'Clara Simanjuntak', industry: 'Management Consulting', companySize: '51–100', businessNeeds: 'Engagement profitability, consultant utilization', planId: 'pl-ent', estimatedValue: 90_000_000, salesOwner: 'Rafi Hakim', stage: 'Business Needs Assessment', expectedClose: '2027-01-15', nextAction: 'Send needs assessment summary', notes: 'Registered via website; 3 offices', source: 'Website and Inbound Leads' },
  { id: 'op3', company: 'PT Omicron Technical Advisory', contactPerson: 'Yoga Pratama', industry: 'Technical Advisory', companySize: '31–50', businessNeeds: 'Resource planning across 12 projects', planId: 'pl-pro', estimatedValue: 35_880_000, salesOwner: 'Rafi Hakim', stage: 'Commercial Negotiation', expectedClose: '2026-11-30', nextAction: 'Negotiate annual discount before trial ends', notes: 'Trial ends 24 Nov', source: 'Product Demonstrations' },
  { id: 'op4', company: 'PT Pi Project Solutions', contactPerson: 'Melati Sukma', industry: 'Project-Based Consulting', companySize: '11–30', businessNeeds: 'Simple project tracking and invoicing', planId: 'pl-starter', estimatedValue: 11_988_000, salesOwner: 'Intan Permata', stage: 'Product Demonstration', expectedClose: '2026-12-05', nextAction: 'Follow up trial usage', notes: '', source: 'Website and Inbound Leads' },
  { id: 'op5', company: 'PT Chi Infrastruktur Advisory', contactPerson: 'Benny Lukman', industry: 'Engineering Consulting', companySize: '51–100', businessNeeds: 'Approval workflow, multi-department KPI', planId: 'pl-ent', estimatedValue: 90_000_000, salesOwner: 'Intan Permata', stage: 'Proposal Submission', expectedClose: '2026-12-18', nextAction: 'Await proposal feedback', notes: 'Proposal v1 sent 18 Nov', source: 'Business Partnerships' },
  { id: 'op6', company: 'PT Psi Konsultan Energi', contactPerson: 'Dian Novitasari', industry: 'Technical Advisory', companySize: '11–30', businessNeeds: 'Timesheet and labor cost', planId: 'pl-pro', estimatedValue: 35_880_000, salesOwner: 'Rafi Hakim', stage: 'Lead Qualification', expectedClose: '2027-01-30', nextAction: 'Qualification call', notes: '', source: 'Referral Programs' },
  { id: 'op7', company: 'PT Omega Lingkungan Lestari', contactPerson: 'Sutrisno', industry: 'Environmental Consulting', companySize: '11–30', businessNeeds: 'AMDAL project document tracking', planId: 'pl-starter', estimatedValue: 11_988_000, salesOwner: 'Intan Permata', stage: 'Lead Generation', expectedClose: '2027-02-15', nextAction: 'Send product brochure', notes: '', source: 'Content Marketing' },
  { id: 'op8', company: 'PT Alfa Mitra Strategi', contactPerson: 'Rizal Fahmi', industry: 'Management Consulting', companySize: '31–50', businessNeeds: 'KPI + evaluation', planId: 'pl-pro', estimatedValue: 35_880_000, salesOwner: 'Rafi Hakim', stage: 'Contract Approval', expectedClose: '2026-11-28', nextAction: 'Legal review of subscription agreement', notes: 'PO in process', source: 'Professional Networking' },
  { id: 'op9', company: 'PT Upsilon Konsultan Teknik', contactPerson: 'Kartika Dewi', industry: 'Engineering Consulting', companySize: '31–50', businessNeeds: 'Project budget control', planId: 'pl-pro', estimatedValue: 35_880_000, salesOwner: 'Intan Permata', stage: 'Customer Onboarding', expectedClose: '2026-08-12', nextAction: 'Training session for PMs', notes: 'Won', source: 'Business Partnerships' },
  { id: 'op10', company: 'PT Tau Enterprise Advisory', contactPerson: 'Dedi Supriadi', industry: 'Business & Financial Advisory', companySize: '51–100', businessNeeds: 'Enterprise config, board reports', planId: 'pl-ent', estimatedValue: 75_000_000, salesOwner: 'Rafi Hakim', stage: 'Subscription Activation', expectedClose: '2026-09-01', nextAction: 'Done — handover to CS', notes: 'Annual Enterprise', source: 'Direct B2B Sales' },
  { id: 'op11', company: 'PT Beta Digital Konsultan', contactPerson: 'Andre Wijaya', industry: 'Management Consulting', companySize: '1–10', businessNeeds: 'Basic project tracking', planId: 'pl-starter', estimatedValue: 11_988_000, salesOwner: 'Intan Permata', stage: 'Lost', expectedClose: '2026-10-30', nextAction: '—', notes: 'Chose a generic PM tool (price)', source: 'Website and Inbound Leads' },
]

/* ── Onboarding ── */
function steps(doneCount: number, start: string): Onboarding['steps'] {
  return ONBOARDING_STEPS.map((s, i) => ({
    ...s,
    done: i < doneCount,
    doneAt: i < doneCount ? d(addDays(parseISO(start), i * 2)) : undefined,
  }))
}
export const onboardings: Onboarding[] = [
  { id: 'ob1', customerId: 'cu19', tenantId: 't-cu19', owner: 'Wahyu Firmansyah', startedAt: '2026-08-25', targetGoLive: '2026-09-20', steps: steps(10, '2026-08-25') },
  { id: 'ob2', customerId: 'cu20', tenantId: 't-cu20', owner: 'Wahyu Firmansyah', startedAt: '2026-08-10', targetGoLive: '2026-09-05', steps: steps(9, '2026-08-10') },
  { id: 'ob3', customerId: 'cu15', tenantId: 't-cu15', owner: 'Nina Lestari', startedAt: '2026-11-08', targetGoLive: '2026-11-28', steps: steps(5, '2026-11-08') },
  { id: 'ob4', customerId: 'cu16', tenantId: 't-cu16', owner: 'Nina Lestari', startedAt: '2026-11-17', targetGoLive: '2026-12-08', steps: steps(3, '2026-11-17') },
  { id: 'ob5', customerId: 'cu12', tenantId: 't-cu12', owner: 'Wahyu Firmansyah', startedAt: '2026-07-15', targetGoLive: '2026-08-05', steps: steps(10, '2026-07-15') },
  { id: 'ob6', customerId: 'cu17', owner: 'Nina Lestari', startedAt: '2026-11-15', targetGoLive: '2026-12-15', steps: steps(1, '2026-11-15') },
]

/* ── Support ── */
export const supportTickets: SupportTicket[] = [
  {
    id: 'tk1', number: 'SUP-1042', customerId: 'cu3', subject: 'Budget approval stuck at Finance step', category: 'Customer Issue', priority: 'High', status: 'In Progress', assignee: 'Bagus Aditya', reporter: 'Eko Wibowo', createdAt: '2026-11-20T09:12:00', updatedAt: '2026-11-22T14:30:00',
    messages: [
      { author: 'Eko Wibowo', from: 'customer', body: 'Budget revision for PRJ-118 has been waiting at Finance for 3 days but Finance cannot see it in their inbox.', at: '2026-11-20T09:12:00' },
      { author: 'Bagus Aditya', from: 'staff', body: 'Thanks Eko — we found the Finance role was not mapped to the delegate approver. Fix in progress.', at: '2026-11-22T14:30:00' },
    ],
  },
  { id: 'tk2', number: 'SUP-1043', customerId: 'cu5', subject: 'How to configure KPI weights per position?', category: 'Product Guidance', priority: 'Medium', status: 'Resolved', assignee: 'Nina Lestari', reporter: 'Joko Susilo', createdAt: '2026-11-18T10:00:00', updatedAt: '2026-11-19T08:45:00', messages: [{ author: 'Joko Susilo', from: 'customer', body: 'We want different KPI weights for Senior vs Junior consultants.', at: '2026-11-18T10:00:00' }, { author: 'Nina Lestari', from: 'staff', body: 'Go to People → KPI Management → Position KPIs and set weight per position. Guide attached.', at: '2026-11-19T08:45:00' }] },
  { id: 'tk3', number: 'SUP-1044', customerId: 'cu9', subject: 'Request: export profitability report to Excel', category: 'Feature Request', priority: 'Low', status: 'Open', assignee: 'Bagus Aditya', reporter: 'Dedi Supriadi', createdAt: '2026-11-21T16:20:00', updatedAt: '2026-11-21T16:20:00', messages: [{ author: 'Dedi Supriadi', from: 'customer', body: 'Board wants the profitability report in Excel format.', at: '2026-11-21T16:20:00' }] },
  { id: 'tk4', number: 'SUP-1045', customerId: 'cu10', subject: 'Cannot pay invoice via virtual account', category: 'Billing', priority: 'Urgent', status: 'Waiting for Customer', assignee: 'Ayu Kartini', reporter: 'Fitri Yanti', createdAt: '2026-11-19T11:05:00', updatedAt: '2026-11-21T09:00:00', messages: [{ author: 'Fitri Yanti', from: 'customer', body: 'VA number shows expired.', at: '2026-11-19T11:05:00' }, { author: 'Ayu Kartini', from: 'staff', body: 'We regenerated the VA. Could you confirm the payment once done?', at: '2026-11-21T09:00:00' }] },
  { id: 'tk5', number: 'SUP-1046', customerId: 'cu2', subject: 'Timesheet approval notifications not received', category: 'Customer Issue', priority: 'Medium', status: 'Open', assignee: 'Bagus Aditya', reporter: 'Siti Rahmawati', createdAt: '2026-11-22T13:40:00', updatedAt: '2026-11-22T13:40:00', messages: [{ author: 'Siti Rahmawati', from: 'customer', body: 'PMs do not receive email when consultants submit timesheets.', at: '2026-11-22T13:40:00' }] },
  { id: 'tk6', number: 'SUP-1039', customerId: 'cu1', subject: 'Great experience with deliverable tracking', category: 'Customer Feedback', priority: 'Low', status: 'Closed', assignee: 'Nina Lestari', reporter: 'Budi Santoso', createdAt: '2026-11-05T08:00:00', updatedAt: '2026-11-06T08:00:00', messages: [{ author: 'Budi Santoso', from: 'customer', body: 'Our PMs love the deliverable review flow.', at: '2026-11-05T08:00:00' }] },
  { id: 'tk7', number: 'SUP-1040', customerId: 'cu8', subject: 'Overhead allocation by working hours — clarification', category: 'Product Guidance', priority: 'Medium', status: 'Resolved', assignee: 'Nina Lestari', reporter: 'Arif Budiman', createdAt: '2026-11-10T09:30:00', updatedAt: '2026-11-11T15:10:00', messages: [{ author: 'Arif Budiman', from: 'customer', body: 'Does overhead allocation use approved or submitted hours?', at: '2026-11-10T09:30:00' }, { author: 'Nina Lestari', from: 'staff', body: 'Approved hours only.', at: '2026-11-11T15:10:00' }] },
  { id: 'tk8', number: 'SUP-1047', customerId: 'cu15', subject: 'Trial extension request', category: 'Billing', priority: 'High', status: 'Open', assignee: 'Ayu Kartini', reporter: 'Yoga Pratama', createdAt: '2026-11-23T08:10:00', updatedAt: '2026-11-23T08:10:00', messages: [{ author: 'Yoga Pratama', from: 'customer', body: 'Could we extend the trial by one week to finish the evaluation?', at: '2026-11-23T08:10:00' }] },
]

/* ── Customer success ── */
export const customerHealth: CustomerHealth[] = [
  ['cu1', 86, 82, 88, 4.6, 'Low', '2026-11-01', 'Quarterly review in Jan'],
  ['cu2', 78, 74, 70, 4.3, 'Low', '2026-10-15', 'Introduce resource planning'],
  ['cu3', 72, 68, 75, 4.1, 'Medium', '2026-10-20', 'Resolve approval ticket SUP-1042'],
  ['cu4', 61, 55, 58, 3.9, 'Medium', '2026-09-30', 'Upsell to Professional'],
  ['cu5', 81, 79, 83, 4.4, 'Low', '2026-11-05', '—'],
  ['cu6', 54, 48, 50, 3.6, 'High', '2026-09-12', 'Adoption workshop — low KPI usage'],
  ['cu7', 66, 60, 62, 4.0, 'Medium', '2026-10-01', 'Check-in call'],
  ['cu8', 84, 85, 80, 4.5, 'Low', '2026-10-28', '—'],
  ['cu9', 90, 92, 88, 4.7, 'Low', '2026-11-12', 'Case study candidate'],
  ['cu10', 38, 40, 30, 3.2, 'High', '2026-08-20', 'Collect overdue invoices; exec sponsor call'],
  ['cu11', 75, 72, 74, 4.2, 'Low', '2026-10-10', '—'],
  ['cu12', 58, 52, 56, 3.8, 'Medium', '2026-11-02', 'Train new HR admin'],
  ['cu13', 22, 18, 10, 2.8, 'High', '2026-09-05', 'Suspended — win-back plan'],
  ['cu19', 88, 84, 90, 4.8, 'Low', '2026-11-15', 'Renewal is annual (Sep 2027)'],
  ['cu20', 70, 64, 72, 4.1, 'Medium', '2026-11-08', 'Complete onboarding step 10'],
].map((r, i) => ({
  id: `ch${i + 1}`,
  customerId: r[0] as string,
  score: r[1] as number,
  adoption: r[2] as number,
  engagement: r[3] as number,
  csat: r[4] as number,
  churnRisk: r[5] as CustomerHealth['churnRisk'],
  lastAccountReview: r[6] as string,
  nextAction: r[7] as string,
}))

export const platformUsers: PlatformUser[] = [
  { id: 'pu1', name: 'Arya Wiratama', email: 'arya@consultingos.id', role: 'SaaS Admin', status: 'Active', lastActive: '2026-11-23T08:30:00' },
  { id: 'pu2', name: 'Rafi Hakim', email: 'rafi@consultingos.id', role: 'Sales', status: 'Active', lastActive: '2026-11-23T09:10:00' },
  { id: 'pu3', name: 'Intan Permata', email: 'intan@consultingos.id', role: 'Sales', status: 'Active', lastActive: '2026-11-22T17:45:00' },
  { id: 'pu4', name: 'Wahyu Firmansyah', email: 'wahyu@consultingos.id', role: 'Customer Success', status: 'Active', lastActive: '2026-11-23T07:55:00' },
  { id: 'pu5', name: 'Nina Lestari', email: 'nina@consultingos.id', role: 'Customer Success', status: 'Active', lastActive: '2026-11-23T08:05:00' },
  { id: 'pu6', name: 'Bagus Aditya', email: 'bagus@consultingos.id', role: 'Support', status: 'Active', lastActive: '2026-11-23T09:20:00' },
  { id: 'pu7', name: 'Ayu Kartini', email: 'ayu@consultingos.id', role: 'SaaS Finance', status: 'Active', lastActive: '2026-11-22T16:00:00' },
]

export const marketingSpend: MarketingSpend[] = Array.from({ length: 11 }, (_, i) => {
  const month = format(addMonths(parseISO('2026-01-01'), i), 'yyyy-MM')
  return { id: `mk${i}`, month, amount: 6_000_000 + ((i * 1_300_000) % 5_000_000), channel: 'All channels' }
})
