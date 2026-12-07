import { addDays, addMonths, differenceInCalendarDays, format, isWeekend, parseISO } from 'date-fns'
import { TODAY } from '../format'
import type {
  Approval,
  AuditLog,
  BdLead,
  Budget,
  ChangeRequest,
  Client,
  Communication,
  Competency,
  Contract,
  CostCategory,
  Deliverable,
  Department,
  Employee,
  EmployeeCompetency,
  Evaluation,
  EvaluationPeriod,
  Expense,
  Invoice,
  KpiDefinition,
  Milestone,
  Objective,
  OverheadPool,
  Payment,
  Phase,
  Position,
  PositionKpi,
  Project,
  ProjectMember,
  Proposal,
  ResourceRequest,
  RevenueRecognition,
  RiskIssue,
  Task,
  TimesheetEntry,
  Training,
  WorkspaceSettings,
  WorkspaceUser,
} from '../types'

const T = 't1'
const d = (date: Date) => format(date, 'yyyy-MM-dd')

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = rng(20261123)

/* ───────────────────────── Organization ───────────────────────── */

export const departments: Department[] = [
  { id: 'd1', tenantId: T, name: 'Management', code: 'MGT', headId: 'e1', function: 'Company strategy, decision making, business oversight, budget approval' },
  { id: 'd2', tenantId: T, name: 'Project & Consulting Operations', code: 'OPS', parentId: 'd1', headId: 'e2', function: 'Project delivery, consulting execution, expert management, work quality' },
  { id: 'd3', tenantId: T, name: 'Human Resources & General Affairs', code: 'HRGA', parentId: 'd1', headId: 'e3', function: 'Employee administration, organization structure, KPI & evaluation, development' },
  { id: 'd4', tenantId: T, name: 'Finance & Administration', code: 'FIN', parentId: 'd1', headId: 'e4', function: 'Budgets, expenses, invoices, payments, financial reports' },
  { id: 'd5', tenantId: T, name: 'Business Development & Client Relations', code: 'BD', parentId: 'd1', headId: 'e6', function: 'Business opportunities, client relations, proposals, sales pipeline' },
  { id: 'd6', tenantId: T, name: 'Geology & Resources', code: 'GEO', parentId: 'd2', headId: 'e8', function: 'Geological modeling and resource estimation' },
  { id: 'd7', tenantId: T, name: 'Mining Engineering', code: 'MEN', parentId: 'd2', headId: 'e9', function: 'Mine planning, scheduling and design' },
  { id: 'd8', tenantId: T, name: 'Geotechnical & Environmental', code: 'GTE', parentId: 'd2', headId: 'e11', function: 'Geotechnical, hydrogeology and environmental studies' },
]

export const competencies: Competency[] = [
  ['cp1', 'Mineral Resource Estimation', 'Technical', 'Block modeling, geostatistics, JORC/KCMI reporting'],
  ['cp2', 'Mine Planning & Scheduling', 'Technical', 'Pit optimization, scheduling, equipment selection'],
  ['cp3', 'Geotechnical Analysis', 'Technical', 'Slope stability, rock mechanics'],
  ['cp4', 'Environmental Assessment (AMDAL)', 'Technical', 'Environmental impact studies and permitting'],
  ['cp5', 'Hydrogeology Modeling', 'Technical', 'Groundwater flow models, dewatering design'],
  ['cp6', 'Data Analysis & GIS', 'Technical', 'Spatial analysis, dashboards, data QA/QC'],
  ['cp7', 'Technical Report Writing', 'Technical', 'Clear, defensible technical reports'],
  ['cp8', 'Project Management', 'Managerial', 'Planning, control, risk, stakeholder management'],
  ['cp9', 'Client & Stakeholder Management', 'Managerial', 'Client communication, expectation management'],
  ['cp10', 'Financial Acumen', 'Managerial', 'Budgeting, cost control, profitability'],
  ['cp11', 'Leadership', 'Behavioral', 'Coaching, decision making, accountability'],
  ['cp12', 'Collaboration & Teamwork', 'Behavioral', 'Cross-functional collaboration'],
  ['cp13', 'HSE Awareness', 'Technical', 'Health, safety and environment on mine sites'],
].map(([id, name, category, description]) => ({ id, tenantId: T, name, category: category as Competency['category'], description }))

type PosSeed = [string, string, string, Position['level'], string | undefined, string, string[], string[], string[]]
const posSeeds: PosSeed[] = [
  ['pos-md', 'Managing Director', 'd1', 'Executive', undefined, 'Lead company strategy and ensure sustainable, profitable growth', ['Set company strategy and annual targets', 'Approve budgets above delegation limits', 'Oversee business performance and key clients'], ['Final approval of budgets, invoices and contracts', 'Approve organization changes'], ['cp8', 'cp10', 'cp11', 'cp9']],
  ['pos-hod-ops', 'Head of Consulting Operations', 'd2', 'Manager', 'pos-md', 'Ensure all projects are delivered on time, on budget and to quality', ['Oversee project portfolio', 'Review resource allocation', 'Coach project managers'], ['Approve resource assignments', 'Approve expenses within limit'], ['cp8', 'cp9', 'cp11']],
  ['pos-hr-mgr', 'HR & GA Manager', 'd3', 'Manager', 'pos-md', 'Build an accountable, high-performing organization', ['Manage KPI framework and evaluation cycles', 'Maintain organization structure', 'Plan training and development'], ['Open/close evaluation periods', 'Validate and publish evaluations'], ['cp11', 'cp12']],
  ['pos-fin-mgr', 'Finance Manager', 'd4', 'Manager', 'pos-md', 'Safeguard financial health and visibility of project profitability', ['Review project budgets', 'Validate invoices and record payments', 'Set internal cost rates and overhead method'], ['Financial review of budgets and expenses', 'Set labor cost rates'], ['cp10', 'cp11']],
  ['pos-bd-mgr', 'Business Development Manager', 'd5', 'Manager', 'pos-md', 'Grow the pipeline and convert opportunities into contracts', ['Manage leads and proposals', 'Maintain client relationships', 'Forecast new business'], ['Submit proposals up to approved pricing'], ['cp9', 'cp10']],
  ['pos-spm', 'Senior Project Manager', 'd2', 'Manager', 'pos-hod-ops', 'Deliver complex consulting projects to client satisfaction', ['Plan and control project scope, schedule and budget', 'Lead project team', 'Manage client communication and deliverables'], ['Approve timesheets and small expenses', 'Request resources'], ['cp8', 'cp9', 'cp10']],
  ['pos-pm', 'Project Manager', 'd2', 'Lead', 'pos-hod-ops', 'Deliver consulting projects on time and on budget', ['Plan tasks and milestones', 'Monitor progress and risks', 'Give project feedback for evaluations'], ['Approve timesheets', 'Verify billing milestones'], ['cp8', 'cp9']],
  ['pos-tl', 'Technical Lead', 'd6', 'Lead', 'pos-hod-ops', 'Own technical quality of project deliverables', ['Review technical work', 'Mentor consultants'], ['Internal approval of deliverables'], ['cp1', 'cp7', 'cp11']],
  ['pos-sc', 'Senior Consultant', 'd7', 'Senior', 'pos-hod-ops', 'Deliver high-quality technical analysis and mentor juniors', ['Lead workstreams', 'Draft key report sections'], [], ['cp2', 'cp3', 'cp7']],
  ['pos-c', 'Consultant', 'd7', 'Staff', 'pos-hod-ops', 'Execute technical analysis and field work', ['Collect and analyze data', 'Prepare report sections', 'Log timesheets daily'], [], ['cp6', 'cp7', 'cp13']],
  ['pos-jc', 'Junior Consultant', 'd7', 'Junior', 'pos-hod-ops', 'Support consultants on data and field work', ['Data entry and QA/QC', 'Field support'], [], ['cp6', 'cp13']],
  ['pos-fin-staff', 'Finance Staff', 'd4', 'Staff', 'pos-fin-mgr', 'Accurate recording of financial transactions', ['Record expenses and payments', 'Prepare invoices'], [], ['cp10']],
  ['pos-hr-staff', 'HR Staff', 'd3', 'Staff', 'pos-hr-mgr', 'Support HR administration', ['Maintain employee records', 'Coordinate training'], [], ['cp12']],
  ['pos-it', 'IT & Admin Officer', 'd3', 'Staff', 'pos-hr-mgr', 'Administer ConsultingOS workspace and office IT', ['Manage users and roles', 'Configure workspace settings'], ['Workspace administration'], ['cp6']],
]
export const positions: Position[] = posSeeds.map(([id, title, dep, level, reportsToId, purpose, responsibilities, authorities, competencyIds]) => ({
  id, tenantId: T, title, departmentId: dep, level, reportsToId, purpose, responsibilities, authorities, competencyIds,
  relations: reportsToId ? 'Internal: department team, PMs. External: clients (as needed)' : 'Board, key clients, partners',
}))

type EmpSeed = [string, string, string, string, string | undefined, number, string]
const empSeeds: EmpSeed[] = [
  ['e1', 'Budi Santoso', 'd1', 'pos-md', undefined, 600_000, '2018-03-01'],
  ['e2', 'Sari Wulandari', 'd2', 'pos-hod-ops', 'e1', 400_000, '2019-01-14'],
  ['e3', 'Rina Kusuma', 'd3', 'pos-hr-mgr', 'e1', 200_000, '2020-06-01'],
  ['e4', 'Dewi Lestari', 'd4', 'pos-fin-mgr', 'e1', 220_000, '2019-08-19'],
  ['e5', 'Andi Pratama', 'd2', 'pos-spm', 'e2', 280_000, '2019-04-01'],
  ['e6', 'Hendra Wijaya', 'd5', 'pos-bd-mgr', 'e1', 250_000, '2021-02-01'],
  ['e7', 'Yusuf Hidayat', 'd2', 'pos-pm', 'e2', 240_000, '2021-07-12'],
  ['e8', 'Maya Anggraini', 'd6', 'pos-tl', 'e2', 260_000, '2020-01-06'],
  ['e9', 'Rizky Ramadhan', 'd7', 'pos-sc', 'e2', 200_000, '2021-03-15'],
  ['e10', 'Putri Ayu', 'd8', 'pos-c', 'e11', 130_000, '2023-02-01'],
  ['e11', 'Agus Setiawan', 'd8', 'pos-sc', 'e2', 200_000, '2020-09-01'],
  ['e12', 'Nadia Putri', 'd6', 'pos-c', 'e8', 120_000, '2023-08-14'],
  ['e13', 'Bayu Saputra', 'd7', 'pos-c', 'e9', 130_000, '2022-05-09'],
  ['e14', 'Lina Marlina', 'd4', 'pos-fin-staff', 'e4', 90_000, '2022-01-10'],
  ['e15', 'Dimas Prasetyo', 'd8', 'pos-c', 'e11', 130_000, '2022-10-03'],
  ['e16', 'Citra Maharani', 'd3', 'pos-hr-staff', 'e3', 85_000, '2024-03-04'],
  ['e17', 'Fajar Nugroho', 'd3', 'pos-it', 'e3', 100_000, '2023-11-20'],
  ['e18', 'Taufik Rahman', 'd7', 'pos-jc', 'e9', 85_000, '2025-07-01'],
]
export const employees: Employee[] = empSeeds.map(([id, name, dep, pos, mgr, rate, join], i) => ({
  id, tenantId: T, employeeNo: `ALC-${String(i + 1).padStart(3, '0')}`, name,
  email: `${name.split(' ')[0].toLowerCase()}@alpha-consulting.co.id`,
  phone: `+62 812 ${3000 + i * 111}-${5100 + i * 37}`,
  departmentId: dep, positionId: pos, managerId: mgr, joinDate: join,
  employmentType: id === 'e18' ? 'Contract' : 'Permanent', status: 'Active', hourlyCostRate: rate,
}))

export const employeeCompetencies: EmployeeCompetency[] = employees.flatMap((e) => {
  const pos = positions.find((p) => p.id === e.positionId)!
  return pos.competencyIds.map((cid, j) => {
    const target = pos.level === 'Junior' ? 2 : pos.level === 'Staff' ? 3 : 4
    const level = Math.max(1, Math.min(5, target + Math.round(rand() * 2 - 1.2)))
    return { id: `ec-${e.id}-${j}`, tenantId: T, employeeId: e.id, competencyId: cid, level, target, assessedAt: '2026-07-15' }
  })
})

/* ───────────────────────── KPI ───────────────────────── */

type KpiSeed = [string, string, KpiDefinition['category'], KpiDefinition['unit'], KpiDefinition['direction'], KpiDefinition['source'], string]
const kpiSeeds: KpiSeed[] = [
  ['k1', 'Billable Utilization', 'Project', '%', 'Higher is better', 'Timesheet', 'Approved billable hours ÷ available hours'],
  ['k2', 'Timesheet Compliance', 'People', '%', 'Higher is better', 'Timesheet', 'Working days with submitted timesheet'],
  ['k3', 'Task Completion Rate', 'Project', '%', 'Higher is better', 'Project', 'Tasks completed by due date ÷ tasks assigned'],
  ['k4', 'Deliverable Acceptance Rate', 'Project', '%', 'Higher is better', 'Project', 'Deliverables accepted without client revision'],
  ['k5', 'On-Time Delivery Rate', 'Project', '%', 'Higher is better', 'Project', 'Milestones delivered on or before due date'],
  ['k6', 'Project Gross Margin', 'Business', '%', 'Higher is better', 'Finance', 'Gross project profit ÷ recognized revenue'],
  ['k7', 'Budget Variance', 'Business', '%', 'Lower is better', 'Finance', 'Absolute deviation from approved budget'],
  ['k8', 'Client Satisfaction', 'Project', 'Score', 'Higher is better', 'Manual', 'Client survey score (1–5)'],
  ['k9', 'Revenue Collected', 'Business', 'IDR', 'Higher is better', 'Finance', 'Cash collected from clients in period'],
  ['k10', 'New Contract Value', 'Business', 'IDR', 'Higher is better', 'Finance', 'Value of contracts signed'],
  ['k11', 'Proposal Win Rate', 'Business', '%', 'Higher is better', 'Manual', 'Proposals won ÷ proposals submitted'],
  ['k12', 'Evaluation Completion', 'People', '%', 'Higher is better', 'Manual', 'Evaluations completed on schedule'],
  ['k13', 'Days Sales Outstanding', 'Business', 'Days', 'Lower is better', 'Finance', 'Average collection days'],
  ['k14', 'Training Hours', 'People', 'Hours', 'Higher is better', 'Manual', 'Learning hours completed'],
  ['k15', 'Teamwork & Collaboration', 'Behavioral', 'Score', 'Higher is better', 'Manual', 'Manager & peer assessment (1–5)'],
  ['k16', 'Report Quality Score', 'Project', 'Score', 'Higher is better', 'Manual', 'Technical lead review score (1–5)'],
]
export const kpiDefinitions: KpiDefinition[] = kpiSeeds.map(([id, name, category, unit, direction, source, description]) => ({ id, tenantId: T, name, category, unit, direction, source, description }))

const posKpiMap: Record<string, [string, number, number][]> = {
  'pos-md': [['k6', 40, 30], ['k10', 30, 5_000_000_000], ['k8', 30, 4.3]],
  'pos-hod-ops': [['k5', 30, 90], ['k6', 30, 28], ['k1', 20, 70], ['k8', 20, 4.2]],
  'pos-hr-mgr': [['k12', 40, 100], ['k14', 30, 16], ['k15', 30, 4]],
  'pos-fin-mgr': [['k13', 40, 45], ['k9', 40, 3_000_000_000], ['k15', 20, 4]],
  'pos-bd-mgr': [['k10', 50, 5_000_000_000], ['k11', 30, 40], ['k8', 20, 4.2]],
  'pos-spm': [['k5', 25, 90], ['k6', 25, 28], ['k7', 20, 5], ['k8', 20, 4.2], ['k15', 10, 4]],
  'pos-pm': [['k5', 25, 90], ['k6', 25, 28], ['k7', 20, 5], ['k8', 20, 4.2], ['k15', 10, 4]],
  'pos-tl': [['k1', 25, 70], ['k16', 30, 4.2], ['k4', 25, 90], ['k15', 20, 4]],
  'pos-sc': [['k1', 30, 75], ['k3', 25, 90], ['k4', 20, 90], ['k16', 15, 4], ['k15', 10, 4]],
  'pos-c': [['k1', 30, 75], ['k3', 25, 90], ['k4', 20, 90], ['k16', 15, 4], ['k15', 10, 4]],
  'pos-jc': [['k1', 30, 70], ['k3', 30, 85], ['k2', 20, 100], ['k15', 20, 3.5]],
  'pos-fin-staff': [['k2', 40, 100], ['k15', 30, 4], ['k14', 30, 8]],
  'pos-hr-staff': [['k2', 40, 100], ['k15', 30, 4], ['k14', 30, 8]],
  'pos-it': [['k2', 40, 100], ['k15', 30, 4], ['k14', 30, 8]],
}
export const positionKpis: PositionKpi[] = Object.entries(posKpiMap).flatMap(([positionId, list]) =>
  list.map(([kpiId, weight, target], i) => ({ id: `pk-${positionId}-${i}`, tenantId: T, positionId, kpiId, weight, target })),
)

export const evaluationPeriods: EvaluationPeriod[] = [
  { id: 'ep-sep', tenantId: T, name: 'September 2026', startDate: '2026-09-01', endDate: '2026-09-30', status: 'Published' },
  { id: 'ep-oct', tenantId: T, name: 'October 2026', startDate: '2026-10-01', endDate: '2026-10-31', status: 'Published' },
  { id: 'ep-nov', tenantId: T, name: 'November 2026', startDate: '2026-11-01', endDate: '2026-11-30', status: 'Open' },
]

/* ───────────────────────── Clients / Contracts / Projects ───────────────────────── */

export const clients: Client[] = [
  ['c1', 'PT Sinar Mahakam Mining', 'Coal Mining', 'Samarinda, Kalimantan Timur', 'Ir. Harun Siregar', 'harun.siregar@sinarmahakam.co.id', '+62 541 733 120'],
  ['c2', 'PT Nikel Celebes Utama', 'Nickel Mining', 'Kendari, Sulawesi Tenggara', 'Drs. Made Wirawan', 'made.wirawan@nikelcelebes.co.id', '+62 401 312 554'],
  ['c3', 'PT Bumi Andalas Mineral', 'Mineral Mining', 'Padang, Sumatera Barat', 'Rahmat Hidayat', 'rahmat@bumiandalas.co.id', '+62 751 442 018'],
  ['c4', 'PT Garuda Emas Resources', 'Gold Mining', 'Mataram, NTB', 'Linda Kusumawati', 'linda.k@garudaemas.co.id', '+62 370 624 771'],
  ['c5', 'PT Batubara Rawa Sejahtera', 'Coal Mining', 'Palembang, Sumatera Selatan', 'Ahmad Fauzi', 'ahmad.fauzi@brs-coal.co.id', '+62 711 355 902'],
  ['c6', 'PT Tembaga Timur Nusantara', 'Copper Mining', 'Jayapura, Papua', 'Yohanes Wenda', 'y.wenda@tembagatimur.co.id', '+62 967 533 210'],
].map(([id, name, industry, address, contactName, contactEmail, phone]) => ({
  id, tenantId: T, name, industry, address, contactName, contactEmail, phone, status: id === 'c6' ? 'Prospect' : 'Active',
}))

type ContractSeed = [string, string, string, string, number, string, string, string, Contract['status'], [string, string, number, string, string?][]]
const contractSeeds: ContractSeed[] = [
  ['k1', 'CTR/ALC/2026/014', 'c1', 'Mine Plan Feasibility Study — Blok Mahakam', 1_000_000_000, '2026-05-25', '2026-06-01', '2026-12-31', 'Active', [['T1', 'Down payment', 20, '2026-06-05'], ['T2', 'Field data compilation accepted', 30, '2026-08-31', 'm-p1-2'], ['T3', 'Draft mine plan submitted', 30, '2026-11-15', 'm-p1-3'], ['T4', 'Final FS report accepted', 20, '2026-12-31', 'm-p1-4']]],
  ['k2', 'CTR/ALC/2026/018', 'c2', 'Nickel Resource Estimation (JORC)', 1_450_000_000, '2026-06-24', '2026-07-01', '2027-02-28', 'Active', [['T1', 'Down payment', 15, '2026-07-10'], ['T2', 'Drilling data validation', 35, '2026-10-15', 'm-p2-2'], ['T3', 'Resource model delivered', 30, '2027-01-15', 'm-p2-3'], ['T4', 'JORC report accepted', 20, '2027-02-28', 'm-p2-4']]],
  ['k3', 'CTR/ALC/2026/007', 'c3', 'AMDAL Environmental Impact Assessment', 780_000_000, '2026-02-20', '2026-03-01', '2026-11-30', 'Active', [['T1', 'Down payment', 30, '2026-03-05'], ['T2', 'KA-ANDAL approved', 40, '2026-07-15', 'm-p3-2'], ['T3', 'Final AMDAL accepted', 30, '2026-11-30', 'm-p3-4']]],
  ['k4', 'CTR/ALC/2026/009', 'c4', 'Geotechnical Slope Stability Review', 520_000_000, '2026-03-25', '2026-04-01', '2026-09-30', 'Completed', [['T1', 'Down payment', 50, '2026-04-05'], ['T2', 'Final report accepted', 50, '2026-10-05', 'm-p4-4']]],
  ['k5', 'CTR/ALC/2025/021', 'c5', 'Hydrogeology Baseline Study', 640_000_000, '2025-08-25', '2025-09-01', '2026-03-31', 'Completed', [['T1', 'Down payment', 40, '2025-09-05'], ['T2', 'Baseline report accepted', 60, '2026-03-31', 'm-p5-4']]],
  ['k6', 'CTR/ALC/2026/022', 'c1', 'Coal Quality & Reserve Audit', 890_000_000, '2026-11-03', '2026-11-10', '2027-04-30', 'Active', [['T1', 'Down payment', 20, '2026-11-20'], ['T2', 'Audit fieldwork complete', 40, '2027-02-15', 'm-p6-2'], ['T3', 'Audit report accepted', 40, '2027-04-30', 'm-p6-4']]],
  ['k7', 'CTR/ALC/2026/016', 'c5', 'Pit Dewatering Design', 420_000_000, '2026-07-25', '2026-08-01', '2027-01-31', 'Active', [['T1', 'Down payment', 30, '2026-08-05'], ['T2', 'Concept design accepted', 40, '2026-10-31', 'm-p8-2'], ['T3', 'Detailed design accepted', 30, '2027-01-31', 'm-p8-4']]],
]
export const contracts: Contract[] = contractSeeds.map(([id, number, clientId, title, value, signDate, startDate, endDate, status, terms]) => ({
  id, tenantId: T, number, title, clientId, value, currency: 'IDR', signDate, startDate, endDate, status,
  scope: `${title}: data review, field work, technical analysis, reporting and client presentations as described in the Terms of Reference.`,
  paymentTerms: terms.map(([t, desc, pct]) => `${t} ${pct}% — ${desc}`).join('; '),
  billingSchedule: terms.map(([term, description, percentage, plannedDate, milestoneId], i) => ({
    id: `${id}-bt${i + 1}`, term, description, percentage, amount: (value * percentage) / 100, plannedDate, milestoneId,
  })),
}))

type ProjSeed = [string, string, string, string, string | undefined, string, string, string, string, Project['status'], number, Project['priority'], number]
const projSeeds: ProjSeed[] = [
  ['p1', 'PRJ-2026-014', 'Mine Plan Feasibility Study — Blok Mahakam', 'c1', 'k1', 'Mine Planning', 'e5', '2026-06-01', '2026-12-31', 'In Progress', 64, 'High', 6],
  ['p2', 'PRJ-2026-018', 'Nickel Resource Estimation (JORC)', 'c2', 'k2', 'Resource Estimation', 'e7', '2026-07-01', '2027-02-28', 'In Progress', 42, 'High', 5],
  ['p3', 'PRJ-2026-007', 'AMDAL Environmental Impact Assessment', 'c3', 'k3', 'Environmental', 'e5', '2026-03-01', '2026-11-30', 'Under Review', 92, 'Medium', 7],
  ['p4', 'PRJ-2026-009', 'Geotechnical Slope Stability Review', 'c4', 'k4', 'Geotechnical', 'e7', '2026-04-01', '2026-09-30', 'Completed', 100, 'Medium', 8],
  ['p5', 'PRJ-2025-021', 'Hydrogeology Baseline Study', 'c5', 'k5', 'Hydrogeology', 'e7', '2025-09-01', '2026-03-31', 'Closed', 100, 'Low', 8],
  ['p6', 'PRJ-2026-022', 'Coal Quality & Reserve Audit', 'c1', 'k6', 'Audit', 'e5', '2026-11-10', '2027-04-30', 'Planning', 6, 'Medium', 4],
  ['p7', 'PRJ-2026-025', 'Copper Prospect Due Diligence', 'c6', undefined, 'Due Diligence', 'e7', '2027-01-11', '2027-03-31', 'Proposed', 0, 'Medium', 1],
  ['p8', 'PRJ-2026-016', 'Pit Dewatering Design', 'c5', 'k7', 'Hydrogeology', 'e7', '2026-08-01', '2027-01-31', 'On Hold', 30, 'Low', 6],
]
export const projects: Project[] = projSeeds.map(([id, code, name, clientId, contractId, category, pmId, startDate, endDate, status, progress, priority, lifecycleStage]) => ({
  id, tenantId: T, code, name, clientId, contractId, category, pmId, sponsorId: 'e2', startDate, endDate, status, progress, priority, lifecycleStage,
  scope: contracts.find((c) => c.id === contractId)?.scope ?? 'Preliminary scope under discussion with client.',
}))

/* ── Phases, milestones, tasks ── */
export const phases: Phase[] = []
export const milestones: Milestone[] = []
export const tasks: Task[] = []

const PHASE_NAMES: Record<string, [string, string][]> = {
  p1: [['Inception', 'Inception Report accepted'], ['Data Collection & Field Visit', 'Field data compilation accepted'], ['Geological Modeling & Mine Design', 'Draft mine plan submitted'], ['Financial Model & Reporting', 'Final FS report accepted']],
  p2: [['Inception & Data Review', 'Data review memo'], ['Drilling Data Validation', 'Drilling data validated'], ['Resource Modeling', 'Resource model delivered'], ['JORC Reporting', 'JORC report accepted']],
  p3: [['Scoping (KA-ANDAL)', 'KA-ANDAL submitted'], ['Baseline Survey', 'KA-ANDAL approved'], ['Impact Analysis', 'ANDAL/RKL-RPL draft'], ['Final AMDAL & Hearing', 'Final AMDAL accepted']],
  p4: [['Data Review', 'Data gap memo'], ['Field Mapping', 'Field mapping complete'], ['Stability Analysis', 'Analysis complete'], ['Reporting', 'Final report accepted']],
  p5: [['Inception', 'Monitoring plan'], ['Monitoring Wells & Sampling', 'Sampling complete'], ['Groundwater Modeling', 'Model calibrated'], ['Reporting', 'Baseline report accepted']],
  p6: [['Planning', 'Audit plan approved'], ['Fieldwork & Sampling', 'Audit fieldwork complete'], ['Reserve Reconciliation', 'Reconciliation complete'], ['Reporting', 'Audit report accepted']],
  p7: [['Proposal', 'Proposal accepted'], ['Site Visit', 'Site visit complete'], ['Assessment', 'Assessment complete'], ['Reporting', 'DD report accepted']],
  p8: [['Data Review', 'Data review memo'], ['Concept Design', 'Concept design accepted'], ['Detailed Design', 'Detailed design draft'], ['Final Design', 'Detailed design accepted']],
}

const TASK_TEMPLATES: Record<string, string[][]> = {
  p1: [
    ['Kick-off meeting with client', 'Review existing exploration data', 'Prepare inception report'],
    ['Site visit — Blok Mahakam', 'Compile drilling database', 'Coal quality sampling plan', 'Field data compilation report'],
    ['Build geological block model', 'Pit optimization (Whittle)', 'Mine scheduling — LOM', 'Waste dump design', 'Draft mine plan report'],
    ['Capex & opex estimation', 'Financial model & NPV', 'Final FS report', 'Client presentation'],
  ],
  p3: [
    ['Scoping workshop', 'Draft KA-ANDAL'],
    ['Air & noise baseline', 'Water quality sampling', 'Socio-economic survey'],
    ['Impact prediction', 'Draft RKL-RPL', 'Draft ANDAL'],
    ['Public consultation', 'Address commission comments', 'Final AMDAL document'],
  ],
}

const assigneesByProject: Record<string, string[]> = {
  p1: ['e8', 'e9', 'e13', 'e12'],
  p2: ['e8', 'e12', 'e18'],
  p3: ['e10', 'e15', 'e11', 'e12'],
  p4: ['e11', 'e15'],
  p5: ['e15', 'e10'],
  p6: ['e9', 'e13'],
  p7: ['e7'],
  p8: ['e11', 'e15'],
}

for (const p of projects) {
  const start = parseISO(p.startDate)
  const total = differenceInCalendarDays(parseISO(p.endDate), start)
  const names = PHASE_NAMES[p.id]
  names.forEach(([phaseName, msName], i) => {
    const ps = addDays(start, Math.round((total * i) / 4))
    const pe = addDays(start, Math.round((total * (i + 1)) / 4))
    const phaseId = `ph-${p.id}-${i + 1}`
    phases.push({ id: phaseId, tenantId: T, projectId: p.id, name: phaseName, order: i + 1, startDate: d(ps), endDate: d(pe) })
    const phaseEndPct = ((i + 1) / 4) * 100
    const phaseStartPct = (i / 4) * 100
    const due = d(pe)
    let status: Milestone['status'] = 'Not Started'
    if (p.progress >= phaseEndPct) status = 'Completed'
    else if (p.progress > phaseStartPct) status = due < TODAY ? 'Delayed' : 'In Progress'
    else if (due < TODAY && p.status !== 'Proposed') status = 'Delayed'
    const msId = `m-${p.id}-${i + 1}`
    milestones.push({ id: msId, tenantId: T, projectId: p.id, phaseId, name: msName, dueDate: due, status, billable: i > 0 })
    const titles = TASK_TEMPLATES[p.id]?.[i] ?? [`${phaseName} — planning`, `${phaseName} — execution`, `${phaseName} — review`]
    const people = assigneesByProject[p.id]
    titles.forEach((title, j) => {
      const tid = `tk-${p.id}-${i + 1}-${j + 1}`
      const tDue = d(addDays(ps, Math.round(((j + 1) * differenceInCalendarDays(pe, ps)) / titles.length)))
      const taskStatus: Task['status'] =
        status === 'Completed' ? 'Done' : status === 'Not Started' ? 'To Do' : j < Math.floor(titles.length / 2) ? 'Done' : j === Math.floor(titles.length / 2) ? 'In Progress' : tDue < TODAY ? 'In Review' : 'To Do'
      tasks.push({ id: tid, tenantId: T, projectId: p.id, milestoneId: msId, title, assigneeId: people[(i + j) % people.length], status: taskStatus, priority: j === 0 ? 'High' : 'Medium', dueDate: tDue, estimateHours: 16 + ((i + j) % 4) * 8 })
      if (j === titles.length - 1 && (p.id === 'p1' || p.id === 'p3')) {
        ;['Outline & structure', 'Write draft', 'Internal QA review'].forEach((st, k) => {
          tasks.push({ id: `${tid}-s${k + 1}`, tenantId: T, projectId: p.id, milestoneId: msId, parentId: tid, title: st, assigneeId: people[(i + j + k) % people.length], status: taskStatus === 'Done' ? 'Done' : k === 0 && taskStatus !== 'To Do' ? 'Done' : 'To Do', priority: 'Medium', dueDate: tDue, estimateHours: 8 })
        })
      }
    })
  })
}

/* ── Team & allocation ── */
type MemSeed = [string, string, ProjectMember['role'], number, string?, string?]
const memberSeeds: MemSeed[] = [
  ['p1', 'e2', 'Project Sponsor', 0], ['p1', 'e5', 'Project Manager', 20], ['p1', 'e8', 'Technical Lead', 25], ['p1', 'e9', 'Senior Consultant', 40, '2026-06-15'], ['p1', 'e13', 'Consultant', 50, '2026-07-01'], ['p1', 'e12', 'Consultant', 20, '2026-08-01'],
  ['p2', 'e2', 'Project Sponsor', 0], ['p2', 'e7', 'Project Manager', 30], ['p2', 'e8', 'Technical Lead', 40], ['p2', 'e12', 'Consultant', 50], ['p2', 'e18', 'Consultant', 80, '2026-08-01'],
  ['p3', 'e2', 'Project Sponsor', 0], ['p3', 'e5', 'Project Manager', 15], ['p3', 'e10', 'Consultant', 70], ['p3', 'e15', 'Consultant', 30], ['p3', 'e11', 'Senior Consultant', 20], ['p3', 'e12', 'Consultant', 40, '2026-10-01'],
  ['p4', 'e2', 'Project Sponsor', 0], ['p4', 'e7', 'Project Manager', 20], ['p4', 'e11', 'Senior Consultant', 50], ['p4', 'e15', 'Consultant', 40],
  ['p5', 'e2', 'Project Sponsor', 0], ['p5', 'e7', 'Project Manager', 20], ['p5', 'e15', 'Consultant', 50], ['p5', 'e10', 'Consultant', 40],
  ['p6', 'e2', 'Project Sponsor', 0], ['p6', 'e5', 'Project Manager', 15], ['p6', 'e9', 'Senior Consultant', 30], ['p6', 'e13', 'Consultant', 40],
  ['p7', 'e7', 'Project Manager', 10],
  ['p8', 'e2', 'Project Sponsor', 0], ['p8', 'e7', 'Project Manager', 10, undefined, '2026-10-15'], ['p8', 'e11', 'Senior Consultant', 30, undefined, '2026-10-15'], ['p8', 'e15', 'Consultant', 20, undefined, '2026-10-15'],
]
export const projectMembers: ProjectMember[] = memberSeeds.map(([projectId, employeeId, role, allocation, s, e], i) => {
  const p = projects.find((x) => x.id === projectId)!
  return { id: `pm${i + 1}`, tenantId: T, projectId, employeeId, role, allocation, startDate: s ?? p.startDate, endDate: e ?? p.endDate }
})

export const resourceRequests: ResourceRequest[] = [
  { id: 'rr1', tenantId: T, projectId: 'p2', requestedById: 'e7', role: 'Senior Consultant', competencyId: 'cp1', allocation: 50, startDate: '2026-12-01', endDate: '2027-02-28', candidateId: 'e9', status: 'Pending Review', note: 'Resource modeling phase needs an experienced estimator.' },
  { id: 'rr2', tenantId: T, projectId: 'p6', requestedById: 'e5', role: 'Consultant', competencyId: 'cp6', allocation: 40, startDate: '2026-11-10', endDate: '2027-04-30', candidateId: 'e13', status: 'Accepted', note: 'Sampling & data QA' },
  { id: 'rr3', tenantId: T, projectId: 'p1', requestedById: 'e5', role: 'Consultant', competencyId: 'cp6', allocation: 20, startDate: '2026-08-01', endDate: '2026-12-31', candidateId: 'e12', status: 'Accepted', note: 'GIS support for pit design' },
]

/* ── Timesheets (weekly summaries before Oct, daily since Oct) ── */
export const timesheets: TimesheetEntry[] = []
let tsSeq = 1
const DAILY_FROM = '2026-10-01'
for (const m of projectMembers) {
  if (m.allocation === 0) continue
  const proj = projects.find((p) => p.id === m.projectId)!
  if (proj.status === 'Proposed') continue
  const myTasks = tasks.filter((t) => t.projectId === m.projectId && t.assigneeId === m.employeeId && !t.parentId)
  const end = [m.endDate, TODAY].sort()[0]
  for (let day = parseISO(m.startDate); d(day) <= end; day = addDays(day, 1)) {
    const ds = d(day)
    if (isWeekend(day)) continue
    const daily = ds >= DAILY_FROM
    if (!daily && day.getDay() !== 5) continue
    const base = daily ? 8 * (m.allocation / 100) : 40 * (m.allocation / 100)
    const hours = Math.max(0.5, Math.round((base * (0.85 + rand() * 0.3)) * 2) / 2)
    const task = myTasks.find((t) => t.dueDate >= ds) ?? myTasks[myTasks.length - 1]
    const status: TimesheetEntry['status'] = ds >= '2026-11-23' ? 'Draft' : ds >= '2026-11-16' ? 'Submitted' : 'Approved'
    timesheets.push({
      id: `ts${tsSeq++}`, tenantId: T, employeeId: m.employeeId, projectId: m.projectId, taskId: task?.id, date: ds, hours,
      description: daily ? (task ? task.title : 'Project coordination') : `Weekly summary — ${task ? task.title : 'project work'}`, status,
    })
  }
}
// non-project time for staff functions (keeps utilization realistic)
for (const e of ['e3', 'e4', 'e14', 'e16', 'e17']) {
  for (let day = parseISO('2026-11-02'); d(day) <= '2026-11-20'; day = addDays(day, 1)) {
    if (isWeekend(day)) continue
    timesheets.push({ id: `ts${tsSeq++}`, tenantId: T, employeeId: e, projectId: 'internal', date: d(day), hours: 8, description: 'Internal / non-billable', status: d(day) >= '2026-11-16' ? 'Submitted' : 'Approved' })
  }
}

/* ── Deliverables ── */
type DelSeed = [string, string, string, string, string, string, string, string, Deliverable['status'], string, string?]
const delSeeds: DelSeed[] = [
  ['dl1', 'p1', 'm-p1-1', 'Inception Report', 'Report', 'e9', 'e8', '2026-06-20', 'Accepted', 'v1.1', '2026-06-24'],
  ['dl2', 'p1', 'm-p1-2', 'Field Data Compilation Report', 'Report', 'e13', 'e8', '2026-08-31', 'Accepted', 'v2.0', '2026-09-04'],
  ['dl3', 'p1', 'm-p1-3', 'Geological Block Model', 'Model / Dataset', 'e8', 'e5', '2026-10-31', 'Approved Internally', 'v1.2'],
  ['dl4', 'p1', 'm-p1-3', 'Draft Mine Plan Report', 'Report', 'e9', 'e8', '2026-11-15', 'Internal Review', 'v0.9'],
  ['dl5', 'p1', 'm-p1-4', 'Final Feasibility Study Report', 'Report', 'e5', 'e2', '2026-12-31', 'Draft', 'v0.1'],
  ['dl6', 'p2', 'm-p2-2', 'Drilling Data Validation Memo', 'Memo', 'e12', 'e8', '2026-10-15', 'Submitted to Client', 'v1.0'],
  ['dl7', 'p2', 'm-p2-3', 'Nickel Resource Block Model', 'Model / Dataset', 'e8', 'e7', '2027-01-15', 'Draft', 'v0.3'],
  ['dl8', 'p2', 'm-p2-4', 'JORC Mineral Resource Report', 'Report', 'e8', 'e2', '2027-02-28', 'Draft', 'v0.1'],
  ['dl9', 'p3', 'm-p3-1', 'KA-ANDAL Document', 'Regulatory Document', 'e10', 'e11', '2026-05-15', 'Accepted', 'v2.1', '2026-06-02'],
  ['dl10', 'p3', 'm-p3-3', 'ANDAL & RKL-RPL Draft', 'Regulatory Document', 'e10', 'e11', '2026-09-30', 'Client Revision Required', 'v1.3'],
  ['dl11', 'p3', 'm-p3-4', 'Final AMDAL Document', 'Regulatory Document', 'e10', 'e5', '2026-11-30', 'Submitted to Client', 'v2.0'],
  ['dl12', 'p4', 'm-p4-4', 'Slope Stability Final Report', 'Report', 'e11', 'e8', '2026-09-30', 'Accepted', 'v1.0', '2026-10-02'],
  ['dl13', 'p5', 'm-p5-4', 'Hydrogeology Baseline Report', 'Report', 'e15', 'e11', '2026-03-31', 'Accepted', 'v1.1', '2026-03-28'],
  ['dl14', 'p6', 'm-p6-1', 'Audit Plan', 'Plan', 'e9', 'e5', '2026-12-05', 'Internal Review', 'v0.5'],
  ['dl15', 'p8', 'm-p8-2', 'Dewatering Concept Design', 'Design', 'e11', 'e7', '2026-10-31', 'Revision Required', 'v0.8'],
]
export const deliverables: Deliverable[] = delSeeds.map(([id, projectId, milestoneId, name, type, picId, reviewerId, targetDate, status, version, acc]) => ({
  id, tenantId: T, projectId, milestoneId, name, type, picId, reviewerId, targetDate, status, version,
  feedback: status === 'Client Revision Required' ? 'Client requests updated traffic impact section and additional water sampling points.' : status === 'Revision Required' ? 'Pump capacity assumptions need sensitivity analysis.' : status === 'Accepted' ? 'Accepted without major comments.' : '',
  clientAcceptedAt: acc,
  history: [
    { version: 'v0.1', note: 'Initial draft', at: d(addDays(parseISO(targetDate), -30)), by: picId },
    ...(version !== 'v0.1' ? [{ version, note: 'Latest revision', at: d(addDays(parseISO(targetDate), -3)), by: picId }] : []),
  ],
}))

export const communications: Communication[] = [
  { id: 'cm1', tenantId: T, projectId: 'p1', type: 'Meeting Minutes', date: '2026-11-18', title: 'Weekly progress meeting #24', summary: 'Reviewed pit optimization results. Client asked for an alternative scenario with lower strip ratio.', participants: 'Ir. Harun Siregar, Andi Pratama, Maya Anggraini, Rizky Ramadhan', recordedById: 'e5', actionItems: [{ text: 'Run alternative pit shell (SR < 6)', picId: 'e9', dueDate: '2026-11-27', done: false }, { text: 'Share updated schedule', picId: 'e5', dueDate: '2026-11-25', done: false }] },
  { id: 'cm2', tenantId: T, projectId: 'p1', type: 'Request for Information', date: '2026-11-10', title: 'RFI-07: Latest topographic survey', summary: 'Requested the October 2026 LiDAR topography for Blok Mahakam.', participants: 'Bayu Saputra → Client survey team', recordedById: 'e13', actionItems: [{ text: 'Client to provide LiDAR data', dueDate: '2026-11-17', done: true }] },
  { id: 'cm3', tenantId: T, projectId: 'p2', type: 'Client Feedback', date: '2026-11-12', title: 'Feedback on validation memo', summary: 'Client accepted QA/QC approach; requests twin-hole analysis for 5 holes.', participants: 'Drs. Made Wirawan, Yusuf Hidayat', recordedById: 'e7', actionItems: [{ text: 'Twin-hole comparison', picId: 'e12', dueDate: '2026-11-30', done: false }] },
  { id: 'cm4', tenantId: T, projectId: 'p3', type: 'Client Discussion', date: '2026-11-05', title: 'AMDAL commission comments', summary: 'Commission requests updated traffic impact analysis.', participants: 'Rahmat Hidayat, Putri Ayu, Andi Pratama', recordedById: 'e10', actionItems: [{ text: 'Update traffic impact section', picId: 'e10', dueDate: '2026-11-20', done: true }] },
  { id: 'cm5', tenantId: T, projectId: 'p2', type: 'Change Request', date: '2026-11-19', title: 'Client asks for 15 additional infill holes', summary: 'Scope increase discussed; CR-2026-018-01 raised.', participants: 'Drs. Made Wirawan, Yusuf Hidayat, Sari Wulandari', recordedById: 'e7', actionItems: [] },
  { id: 'cm6', tenantId: T, projectId: 'p4', type: 'Client Approval', date: '2026-10-02', title: 'Final report acceptance', summary: 'Client signed acceptance certificate (BAST).', participants: 'Linda Kusumawati, Yusuf Hidayat', recordedById: 'e7', actionItems: [] },
  { id: 'cm7', tenantId: T, projectId: 'p8', type: 'Meeting', date: '2026-10-14', title: 'Project on hold — permit pending', summary: 'Client paused work pending water use permit (SIPA).', participants: 'Ahmad Fauzi, Yusuf Hidayat', recordedById: 'e7', actionItems: [{ text: 'Client to update on SIPA status', dueDate: '2026-12-01', done: false }] },
]

export const risksIssues: RiskIssue[] = [
  { id: 'ri1', tenantId: T, projectId: 'p1', kind: 'Risk', title: 'Draft mine plan milestone slipping', description: 'Alternative pit scenario requested by client adds ~2 weeks.', category: 'Schedule', impact: 4, likelihood: 4, mitigation: 'Parallelize scheduling with dump design; add GIS support.', picId: 'e5', targetDate: '2026-12-05', status: 'Mitigating' },
  { id: 'ri2', tenantId: T, projectId: 'p1', kind: 'Risk', title: 'Labor cost trending above budget', description: 'Approved hours at 64% progress are close to labor budget.', category: 'Cost', impact: 3, likelihood: 4, mitigation: 'Weekly hour burn review; restrict non-critical rework.', picId: 'e5', targetDate: '2026-12-15', status: 'Monitoring' },
  { id: 'ri3', tenantId: T, projectId: 'p2', kind: 'Issue', title: 'Assay lab turnaround delayed', description: 'External lab backlog — 3 weeks delay on 120 samples.', category: 'Schedule', impact: 4, likelihood: 5, mitigation: 'Use secondary accredited lab for 50% of samples.', picId: 'e7', targetDate: '2026-11-30', status: 'Open' },
  { id: 'ri4', tenantId: T, projectId: 'p2', kind: 'Risk', title: 'Scope creep — infill drilling', description: 'Client requests additional holes beyond contract.', category: 'Scope', impact: 3, likelihood: 3, mitigation: 'Handle via formal change request CR-2026-018-01.', picId: 'e7', targetDate: '2026-12-01', status: 'Mitigating' },
  { id: 'ri5', tenantId: T, projectId: 'p3', kind: 'Risk', title: 'Commission approval delay', description: 'Regulatory hearing date not yet confirmed.', category: 'Client', impact: 4, likelihood: 2, mitigation: 'Weekly follow-up with environmental agency.', picId: 'e5', targetDate: '2026-12-10', status: 'Monitoring' },
  { id: 'ri6', tenantId: T, projectId: 'p1', kind: 'Risk', title: 'Site access during rainy season', description: 'Heavy rain may block access road to Blok Mahakam.', category: 'Safety', impact: 3, likelihood: 3, mitigation: 'Schedule remaining site visits before mid-December.', picId: 'e9', targetDate: '2026-12-10', status: 'Open' },
  { id: 'ri7', tenantId: T, projectId: 'p8', kind: 'Issue', title: 'Project on hold — water use permit', description: 'Client cannot proceed without SIPA.', category: 'Client', impact: 3, likelihood: 5, mitigation: 'Reassign team temporarily; keep budget frozen.', picId: 'e7', targetDate: '2026-12-01', status: 'Open' },
  { id: 'ri8', tenantId: T, projectId: 'p4', kind: 'Issue', title: 'Late payment of final invoice', description: 'Final invoice overdue since 4 Nov.', category: 'Cost', impact: 2, likelihood: 4, mitigation: 'Finance to escalate with client finance.', picId: 'e4', targetDate: '2026-11-30', status: 'Open' },
]

export const changeRequests: ChangeRequest[] = [
  { id: 'cr1', tenantId: T, projectId: 'p1', number: 'CR-2026-014-01', title: 'Additional drilling data review', description: 'Review 2025 infill drilling (42 holes) not in original ToR.', reason: 'Client provided new data after inception.', requestedById: 'e5', date: '2026-08-10', costImpact: 50_000_000, scheduleImpactDays: 0, resourceImpact: '+20% Senior Consultant for 6 weeks', status: 'Approved', history: [{ at: '2026-08-10', by: 'Andi Pratama', action: 'Submitted' }, { at: '2026-08-12', by: 'Dewi Lestari', action: 'Finance reviewed' }, { at: '2026-08-14', by: 'Budi Santoso', action: 'Approved' }] },
  { id: 'cr2', tenantId: T, projectId: 'p2', number: 'CR-2026-018-01', title: '15 additional infill holes in resource model', description: 'Incorporate 15 new infill holes into resource model and update JORC classification.', reason: 'Client request (meeting 19 Nov).', requestedById: 'e7', date: '2026-11-20', costImpact: 120_000_000, scheduleImpactDays: 30, resourceImpact: '+50% Senior Consultant (Dec–Feb)', status: 'Pending Approval', history: [{ at: '2026-11-20', by: 'Yusuf Hidayat', action: 'Submitted' }] },
  { id: 'cr3', tenantId: T, projectId: 'p3', number: 'CR-2026-007-01', title: 'Extended traffic impact study', description: 'Add traffic impact analysis for haul road crossing.', reason: 'AMDAL commission comment.', requestedById: 'e5', date: '2026-11-06', costImpact: 18_000_000, scheduleImpactDays: 7, resourceImpact: 'None', status: 'Implemented', history: [{ at: '2026-11-06', by: 'Andi Pratama', action: 'Submitted' }, { at: '2026-11-07', by: 'Budi Santoso', action: 'Approved' }, { at: '2026-11-20', by: 'Andi Pratama', action: 'Implemented' }] },
]

/* ───────────────────────── Business Performance ───────────────────────── */

export const costCategories: CostCategory[] = [
  ['cc1', 'LAB', 'Labor Cost', 'Approved hours × internal hourly cost rate'],
  ['cc2', 'TRN', 'Transportation', 'Flights, land transport, fuel'],
  ['cc3', 'ACC', 'Accommodation', 'Hotel, mess, per diem'],
  ['cc4', 'EQP', 'Equipment', 'Equipment rental, software licenses'],
  ['cc5', 'OPS', 'Operational Expenses', 'Printing, communication, consumables'],
  ['cc6', 'EXT', 'External Services', 'Laboratory, sub-consultants, surveys'],
  ['cc7', 'OTH', 'Other Costs', 'Contingency and other'],
].map(([id, code, name, description]) => ({ id, tenantId: T, code, name, description }))

const budgetLines = (vals: number[]) => vals.map((amount, i) => ({ categoryId: `cc${i + 1}`, amount }))
export const budgets: Budget[] = [
  { id: 'bg1', tenantId: T, projectId: 'p1', version: 1, status: 'Superseded', isActive: false, preparedById: 'e5', preparedAt: '2026-05-28', approvedAt: '2026-06-02', reason: 'Initial budget', lines: budgetLines([250e6, 60e6, 40e6, 70e6, 40e6, 140e6, 50e6]) },
  { id: 'bg2', tenantId: T, projectId: 'p1', version: 2, status: 'Approved', isActive: true, preparedById: 'e5', preparedAt: '2026-08-12', approvedAt: '2026-08-14', reason: 'CR-2026-014-01 additional drilling data review (+Rp50 jt labor)', lines: budgetLines([300e6, 60e6, 40e6, 70e6, 40e6, 140e6, 50e6]) },
  { id: 'bg3', tenantId: T, projectId: 'p2', version: 1, status: 'Approved', isActive: true, preparedById: 'e7', preparedAt: '2026-06-28', approvedAt: '2026-07-02', reason: 'Initial budget', lines: budgetLines([380e6, 90e6, 70e6, 60e6, 40e6, 300e6, 60e6]) },
  { id: 'bg4', tenantId: T, projectId: 'p3', version: 1, status: 'Approved', isActive: true, preparedById: 'e5', preparedAt: '2026-02-25', approvedAt: '2026-03-01', reason: 'Initial budget', lines: budgetLines([230e6, 45e6, 35e6, 20e6, 30e6, 140e6, 40e6]) },
  { id: 'bg5', tenantId: T, projectId: 'p4', version: 1, status: 'Approved', isActive: true, preparedById: 'e7', preparedAt: '2026-03-28', approvedAt: '2026-04-01', reason: 'Initial budget', lines: budgetLines([170e6, 35e6, 25e6, 30e6, 15e6, 60e6, 20e6]) },
  { id: 'bg6', tenantId: T, projectId: 'p5', version: 1, status: 'Approved', isActive: true, preparedById: 'e7', preparedAt: '2025-08-28', approvedAt: '2025-09-01', reason: 'Initial budget', lines: budgetLines([200e6, 40e6, 30e6, 45e6, 20e6, 80e6, 25e6]) },
  { id: 'bg7', tenantId: T, projectId: 'p6', version: 1, status: 'Pending Approval', isActive: false, preparedById: 'e5', preparedAt: '2026-11-12', reason: 'Initial budget', lines: budgetLines([280e6, 55e6, 40e6, 25e6, 25e6, 150e6, 45e6]) },
  { id: 'bg8', tenantId: T, projectId: 'p8', version: 1, status: 'Approved', isActive: true, preparedById: 'e7', preparedAt: '2026-07-28', approvedAt: '2026-08-01', reason: 'Initial budget', lines: budgetLines([140e6, 25e6, 20e6, 25e6, 10e6, 50e6, 20e6]) },
  { id: 'bg9', tenantId: T, projectId: 'p7', version: 1, status: 'Draft', isActive: false, preparedById: 'e7', preparedAt: '2026-11-18', reason: 'Preliminary estimate for proposal', lines: budgetLines([90e6, 35e6, 20e6, 5e6, 5e6, 20e6, 10e6]) },
]

type ExpSeed = [string, string, number, string, string, string, Expense['status'], boolean?, boolean?]
const expSeeds: ExpSeed[] = [
  ['p1', 'cc2', 18_400_000, '2026-06-16', 'e9', 'Flights JKT–BPN for site visit team (4 pax)', 'Paid'],
  ['p1', 'cc3', 12_600_000, '2026-06-20', 'e9', 'Mess & per diem site visit (5 days)', 'Paid'],
  ['p1', 'cc6', 46_000_000, '2026-07-08', 'e5', 'Coal quality laboratory analysis (85 samples)', 'Paid'],
  ['p1', 'cc4', 28_500_000, '2026-07-15', 'e8', 'Mining software license (6 months)', 'Paid'],
  ['p1', 'cc2', 14_200_000, '2026-08-11', 'e13', 'Second site visit — flights & car rental', 'Paid'],
  ['p1', 'cc3', 9_800_000, '2026-08-15', 'e13', 'Accommodation second site visit', 'Paid'],
  ['p1', 'cc6', 38_500_000, '2026-08-25', 'e5', 'Drone topographic survey sub-contractor', 'Paid'],
  ['p1', 'cc5', 6_200_000, '2026-09-10', 'e5', 'Printing & binding of interim reports', 'Paid'],
  ['p1', 'cc4', 11_000_000, '2026-10-02', 'e8', 'Workstation rental for modeling', 'Approved'],
  ['p1', 'cc5', 4_300_000, '2026-10-20', 'e5', 'Client workshop venue & consumption', 'Approved'],
  ['p1', 'cc2', 8_500_000, '2026-11-19', 'e9', 'Flights for alternative pit site check', 'Pending Approval'],
  ['p1', 'cc7', 14_000_000, '2026-11-20', 'e5', 'Urgent independent peer review (not in budget line)', 'Pending Approval', true],
  ['p1', 'cc5', 1_250_000, '2026-11-21', 'e13', 'Courier of core samples', 'Pending Approval'],
  ['p2', 'cc2', 24_000_000, '2026-07-20', 'e7', 'Flights JKT–KDI team mobilization', 'Paid'],
  ['p2', 'cc3', 21_500_000, '2026-07-28', 'e18', 'Camp accommodation 3 weeks', 'Paid'],
  ['p2', 'cc6', 96_000_000, '2026-08-30', 'e7', 'Assay laboratory — batch 1 (220 samples)', 'Paid'],
  ['p2', 'cc6', 64_000_000, '2026-10-18', 'e7', 'Assay laboratory — batch 2', 'Approved'],
  ['p2', 'cc4', 18_000_000, '2026-09-05', 'e8', 'Geostatistics software license', 'Paid'],
  ['p2', 'cc2', 3_800_000, '2026-11-14', 'e18', 'Local transport — sample delivery', 'Returned'],
  ['p3', 'cc6', 72_000_000, '2026-05-10', 'e5', 'Water & air quality laboratory', 'Paid'],
  ['p3', 'cc2', 26_000_000, '2026-04-20', 'e10', 'Baseline survey travel', 'Paid'],
  ['p3', 'cc3', 19_500_000, '2026-04-28', 'e10', 'Baseline survey accommodation', 'Paid'],
  ['p3', 'cc5', 15_000_000, '2026-09-15', 'e10', 'Public consultation event', 'Paid'],
  ['p3', 'cc6', 18_000_000, '2026-11-12', 'e5', 'Traffic counting sub-contractor (CR-01)', 'Approved', true],
  ['p4', 'cc6', 42_000_000, '2026-05-12', 'e11', 'Rock mechanics laboratory tests', 'Paid'],
  ['p4', 'cc2', 21_000_000, '2026-04-25', 'e11', 'Field mapping travel', 'Paid'],
  ['p4', 'cc3', 13_000_000, '2026-05-02', 'e15', 'Field mapping accommodation', 'Paid'],
  ['p4', 'cc4', 16_000_000, '2026-06-01', 'e11', 'Slope stability software', 'Paid'],
  ['p5', 'cc6', 61_000_000, '2025-11-10', 'e15', 'Monitoring well drilling sub-contractor', 'Paid'],
  ['p5', 'cc2', 27_000_000, '2025-10-05', 'e15', 'Field travel', 'Paid'],
  ['p5', 'cc3', 18_000_000, '2025-10-12', 'e10', 'Field accommodation', 'Paid'],
  ['p5', 'cc4', 30_000_000, '2025-12-01', 'e15', 'Groundwater modeling software', 'Paid'],
  ['p6', 'cc2', 9_600_000, '2026-11-17', 'e9', 'Audit kick-off travel', 'Approved'],
  ['p8', 'cc6', 24_000_000, '2026-09-02', 'e11', 'Pumping test sub-contractor', 'Paid'],
  ['p8', 'cc2', 11_500_000, '2026-08-20', 'e15', 'Site visit travel', 'Paid'],
]
export const expenses: Expense[] = expSeeds.map(([projectId, categoryId, amount, date, submittedById, description, status, outOfBudget, emergency], i) => ({
  id: `ex${i + 1}`, tenantId: T, number: `EXP-${date.slice(2, 4)}${date.slice(5, 7)}-${String(i + 1).padStart(3, '0')}`,
  projectId, categoryId, submittedById, date, amount, description,
  hasReceipt: status !== 'Returned', outOfBudget: !!outOfBudget, emergency: !!emergency, status,
}))

/* Invoices */
type InvSeed = [string, string, string, number, Invoice['status'], string, string, number?]
// [contractId, termIndex, projectId, ... ]
const invSeeds: InvSeed[] = [
  ['k1', 'k1-bt1', 'p1', 0, 'Paid', '2026-06-05', '2026-06-25'],
  ['k1', 'k1-bt2', 'p1', 1, 'Paid', '2026-09-01', '2026-09-22'],
  ['k1', 'k1-bt3', 'p1', 2, 'Pending Approval', '2026-11-16', ''],
  ['k2', 'k2-bt1', 'p2', 0, 'Paid', '2026-07-10', '2026-07-30'],
  ['k2', 'k2-bt2', 'p2', 1, 'Partially Paid', '2026-10-15', '2026-11-10', 300_000_000],
  ['k3', 'k3-bt1', 'p3', 0, 'Paid', '2026-03-05', '2026-03-26'],
  ['k3', 'k3-bt2', 'p3', 1, 'Paid', '2026-07-16', '2026-08-12'],
  ['k4', 'k4-bt1', 'p4', 0, 'Paid', '2026-04-06', '2026-04-27'],
  ['k4', 'k4-bt2', 'p4', 1, 'Overdue', '2026-10-05', ''],
  ['k5', 'k5-bt1', 'p5', 0, 'Paid', '2025-09-05', '2025-09-29'],
  ['k5', 'k5-bt2', 'p5', 1, 'Paid', '2026-04-02', '2026-04-24'],
  ['k6', 'k6-bt1', 'p6', 0, 'Sent', '2026-11-20', ''],
  ['k7', 'k7-bt1', 'p8', 0, 'Paid', '2026-08-05', '2026-08-26'],
]
export const invoices: Invoice[] = []
export const payments: Payment[] = []
invSeeds.forEach(([contractId, termId, projectId, , status, issueDate, paidDate, partial], i) => {
  const c = contracts.find((x) => x.id === contractId)!
  const term = c.billingSchedule.find((b) => b.id === termId)!
  const id = `inv${i + 1}`
  const subtotal = term.amount
  const total = subtotal * 1.11
  invoices.push({
    id, tenantId: T, number: `INV/ALC/${issueDate.slice(0, 4)}/${String(i + 41).padStart(4, '0')}`, clientId: c.clientId, contractId, projectId, billingTermId: termId,
    issueDate, dueDate: d(addDays(parseISO(issueDate), 30)), items: [{ description: `${term.term} — ${term.description} (${term.percentage}% of contract ${c.number})`, amount: subtotal }],
    taxRate: 11, status, notes: '',
  })
  if (status === 'Paid') payments.push({ id: `pay${i + 1}`, tenantId: T, invoiceId: id, clientId: c.clientId, date: paidDate, amount: total, method: 'Bank Transfer', reference: `BCA-${(7700 + i * 131).toString()}` })
  if (status === 'Partially Paid' && partial) payments.push({ id: `pay${i + 1}`, tenantId: T, invoiceId: id, clientId: c.clientId, date: paidDate, amount: partial, method: 'Bank Transfer', reference: `MDR-${(5400 + i * 77).toString()}` })
})

/* Revenue recognition — percentage of completion, spread monthly */
export const revenueRecognitions: RevenueRecognition[] = []
for (const p of projects) {
  const c = contracts.find((x) => x.id === p.contractId)
  if (!c || p.progress === 0) continue
  const total = (c.value * p.progress) / 100
  const startM = parseISO(`${p.startDate.slice(0, 7)}-01`)
  const lastActive = p.id === 'p8' ? '2026-10-15' : [p.endDate, TODAY].sort()[0]
  const months: string[] = []
  for (let m = startM; format(m, 'yyyy-MM') <= lastActive.slice(0, 7); m = addMonths(m, 1)) months.push(format(m, 'yyyy-MM'))
  const weights = months.map((_, i) => 1 + Math.sin(i + 1) * 0.25)
  const wsum = weights.reduce((a, b) => a + b, 0)
  months.forEach((m, i) =>
    revenueRecognitions.push({ id: `rv-${p.id}-${m}`, tenantId: T, projectId: p.id, period: m, amount: Math.round((total * weights[i]) / wsum / 1e5) * 1e5, basis: 'Percentage of Completion', note: `${p.code} progress update` }),
  )
}

export const overheadPools: OverheadPool[] = [
  { id: 'oh1', tenantId: T, period: '2026-09', name: 'Office rent, utilities & shared staff', amount: 92_000_000, method: 'Working Hours', status: 'Allocated' },
  { id: 'oh2', tenantId: T, period: '2026-10', name: 'Office rent, utilities & shared staff', amount: 94_500_000, method: 'Working Hours', status: 'Allocated' },
  { id: 'oh3', tenantId: T, period: '2026-11', name: 'Office rent, utilities & shared staff', amount: 93_000_000, method: 'Working Hours', status: 'Draft' },
]

export const bdLeads: BdLead[] = [
  { id: 'bd1', tenantId: T, company: 'PT Tembaga Timur Nusantara', contact: 'Yohanes Wenda', industry: 'Copper Mining', service: 'Due Diligence', source: 'Referral', estimatedValue: 650_000_000, probability: 60, stage: 'Negotiation', ownerId: 'e6', expectedClose: '2026-12-15', nextAction: 'Finalize fee and payment terms' },
  { id: 'bd2', tenantId: T, company: 'PT Nikel Celebes Utama', contact: 'Drs. Made Wirawan', industry: 'Nickel Mining', service: 'Mine Plan Feasibility', source: 'Existing Client', estimatedValue: 1_800_000_000, probability: 40, stage: 'Proposal', ownerId: 'e6', expectedClose: '2027-01-31', nextAction: 'Present proposal to client BoD' },
  { id: 'bd3', tenantId: T, company: 'PT Sinar Mahakam Mining', contact: 'Ir. Harun Siregar', industry: 'Coal Mining', service: 'Geotechnical Monitoring', source: 'Existing Client', estimatedValue: 480_000_000, probability: 50, stage: 'Qualified', ownerId: 'e6', expectedClose: '2027-02-15', nextAction: 'Site visit to scope work' },
  { id: 'bd4', tenantId: T, company: 'PT Kalbar Bauksit Prima', contact: 'Stefanus Kurnia', industry: 'Bauxite Mining', service: 'Environmental (AMDAL)', source: 'Industry Event', estimatedValue: 820_000_000, probability: 20, stage: 'Prospect', ownerId: 'e6', expectedClose: '2027-03-31', nextAction: 'Intro meeting' },
  { id: 'bd5', tenantId: T, company: 'PT Maluku Mineral Jaya', contact: 'Hasan Tuasikal', industry: 'Nickel Mining', service: 'Resource Estimation', source: 'Website', estimatedValue: 950_000_000, probability: 10, stage: 'Lead', ownerId: 'e6', expectedClose: '2027-04-30', nextAction: 'Qualification call' },
  { id: 'bd6', tenantId: T, company: 'PT Garuda Emas Resources', contact: 'Linda Kusumawati', industry: 'Gold Mining', service: 'Geotechnical Phase 2', source: 'Existing Client', estimatedValue: 610_000_000, probability: 100, stage: 'Won', ownerId: 'e6', expectedClose: '2026-11-10', nextAction: 'Prepare contract' },
  { id: 'bd7', tenantId: T, company: 'PT Sumatra Coal Energi', contact: 'Rudy Hartono', industry: 'Coal Mining', service: 'Reserve Audit', source: 'Tender', estimatedValue: 700_000_000, probability: 0, stage: 'Lost', ownerId: 'e6', expectedClose: '2026-10-20', nextAction: '—' },
]
export const proposals: Proposal[] = [
  { id: 'pr1', tenantId: T, leadId: 'bd1', number: 'PROP/ALC/2026/031', title: 'Copper Prospect Due Diligence', value: 650_000_000, version: 2, submittedAt: '2026-11-12', status: 'Revised' },
  { id: 'pr2', tenantId: T, leadId: 'bd2', number: 'PROP/ALC/2026/033', title: 'Nickel Mine Plan Feasibility Study', value: 1_800_000_000, version: 1, submittedAt: '2026-11-18', status: 'Submitted' },
  { id: 'pr3', tenantId: T, leadId: 'bd6', number: 'PROP/ALC/2026/027', title: 'Geotechnical Phase 2', value: 610_000_000, version: 1, submittedAt: '2026-10-25', status: 'Accepted' },
  { id: 'pr4', tenantId: T, leadId: 'bd7', number: 'PROP/ALC/2026/022', title: 'Coal Reserve Audit', value: 700_000_000, version: 1, submittedAt: '2026-09-30', status: 'Rejected' },
]

/* ───────────────────────── Evaluations ───────────────────────── */
function scoreFor(kpi: KpiDefinition, target: number, actual: number) {
  const ratio = kpi.direction === 'Lower is better' ? target / Math.max(actual, 0.0001) : actual / target
  return Math.max(1, Math.min(5, Math.round((ratio * 4 - 0.4) * 2) / 2))
}
export const evaluations: Evaluation[] = []
const pmOf: Record<string, string> = {}
for (const m of projectMembers) if (m.role !== 'Project Manager' && m.role !== 'Project Sponsor') pmOf[m.employeeId] = projects.find((p) => p.id === m.projectId)!.pmId
for (const period of evaluationPeriods) {
  for (const e of employees) {
    if (e.id === 'e1') continue
    const pk = positionKpis.filter((x) => x.positionId === e.positionId)
    let status: Evaluation['status'] = 'Published'
    if (period.id === 'ep-nov') {
      const order: Evaluation['status'][] = ['Not Started', 'Submitted', 'Manager Reviewed', 'Submitted', 'Not Started']
      status = e.id === 'e10' ? 'Not Started' : e.id === 'e13' ? 'Submitted' : e.id === 'e12' ? 'Manager Reviewed' : order[Number(e.id.slice(1)) % order.length]
    }
    const items = pk.map((x) => {
      const kpi = kpiDefinitions.find((k) => k.id === x.kpiId)!
      const variance = 0.78 + rand() * 0.38
      const actualRaw = kpi.direction === 'Lower is better' ? x.target / variance : x.target * variance
      const actual = kpi.unit === 'IDR' ? Math.round(actualRaw / 1e6) * 1e6 : Math.round(actualRaw * 10) / 10
      const filled = status !== 'Not Started'
      const s = scoreFor(kpi, x.target, actual)
      return {
        kpiId: x.kpiId, weight: x.weight, target: x.target,
        actual: filled ? actual : undefined,
        selfScore: filled ? Math.min(5, s + (rand() > 0.6 ? 0.5 : 0)) : undefined,
        managerScore: status === 'Manager Reviewed' || status === 'HR Validated' || status === 'Published' ? s : undefined,
        evidence: filled ? (kpi.source === 'Timesheet' ? 'Auto-calculated from approved timesheets' : kpi.source === 'Project' ? 'Project tracker & deliverable log' : 'Supporting documents attached') : undefined,
      }
    })
    const final = items.every((i) => i.managerScore !== undefined) ? Math.round((items.reduce((a, i) => a + i.weight * (i.managerScore ?? 0), 0) / 100) * 100) / 100 : undefined
    const pm = pmOf[e.id]
    evaluations.push({
      id: `ev-${period.id}-${e.id}`, tenantId: T, periodId: period.id, employeeId: e.id, evaluatorId: e.managerId, status, items,
      projectFeedback: pm && status !== 'Not Started' ? [{ projectId: projectMembers.find((m) => m.employeeId === e.id && m.role !== 'Project Manager')!.projectId, pmId: pm, rating: Math.round((3.5 + rand() * 1.4) * 2) / 2, notes: 'Reliable contributor; good quality analysis. Keep improving documentation speed.' }] : [],
      finalScore: final,
      managerNote: final ? (final >= 4 ? 'Strong month — exceeded key targets.' : final >= 3 ? 'Solid performance; meets expectations.' : 'Needs a focused improvement plan.') : undefined,
    })
  }
}

export const objectives: Objective[] = [
  { id: 'ok1', tenantId: T, title: 'Grow profitable consulting revenue', level: 'Company', ownerId: 'e1', period: 'FY2026', status: 'On Track', keyResults: [{ title: 'Sign Rp5 M of new contracts', target: 5000, current: 3240, unit: 'Rp jt' }, { title: 'Average gross project margin ≥ 28%', target: 28, current: 26.4, unit: '%' }, { title: 'DSO ≤ 45 days', target: 45, current: 52, unit: 'days' }] },
  { id: 'ok2', tenantId: T, title: 'Deliver every project on time and on budget', level: 'Department', ownerId: 'e2', departmentId: 'd2', period: 'H2 2026', status: 'At Risk', keyResults: [{ title: 'On-time milestone delivery ≥ 90%', target: 90, current: 78, unit: '%' }, { title: 'All projects with approved budget', target: 100, current: 88, unit: '%' }, { title: 'Billable utilization ≥ 70%', target: 70, current: 66, unit: '%' }] },
  { id: 'ok3', tenantId: T, title: 'Implement a formal KPI & evaluation system', level: 'Department', ownerId: 'e3', departmentId: 'd3', period: 'H2 2026', status: 'On Track', keyResults: [{ title: 'KPIs defined for all positions', target: 14, current: 14, unit: 'positions' }, { title: 'Monthly evaluation completion', target: 100, current: 94, unit: '%' }, { title: 'Training hours per employee', target: 16, current: 11, unit: 'hours' }] },
  { id: 'ok4', tenantId: T, title: 'Become the go-to environmental specialist', level: 'Individual', ownerId: 'e10', departmentId: 'd8', period: 'H2 2026', status: 'On Track', keyResults: [{ title: 'Complete AMDAL certification', target: 1, current: 1, unit: 'cert' }, { title: 'Lead 2 regulatory documents', target: 2, current: 2, unit: 'docs' }, { title: 'Deliverable acceptance ≥ 90%', target: 90, current: 85, unit: '%' }] },
  { id: 'ok5', tenantId: T, title: 'Faster cash collection', level: 'Department', ownerId: 'e4', departmentId: 'd4', period: 'Q4 2026', status: 'Off Track', keyResults: [{ title: 'Overdue receivables < Rp100 jt', target: 100, current: 412, unit: 'Rp jt' }, { title: 'Invoices issued ≤ 3 days after milestone', target: 100, current: 80, unit: '%' }] },
]

export const trainings: Training[] = [
  { id: 'tr1', tenantId: T, title: 'JORC Code 2012 Competent Person Workshop', provider: 'PERHAPI', competencyId: 'cp1', startDate: '2026-09-15', durationHours: 16, cost: 18_000_000, participantIds: ['e8', 'e12', 'e18'], status: 'Completed' },
  { id: 'tr2', tenantId: T, title: 'AMDAL Certification (Ketua Tim)', provider: 'INTAKINDO', competencyId: 'cp4', startDate: '2026-07-06', durationHours: 40, cost: 12_500_000, participantIds: ['e10'], status: 'Completed' },
  { id: 'tr3', tenantId: T, title: 'Project Management Fundamentals', provider: 'Internal — Sari Wulandari', competencyId: 'cp8', startDate: '2026-11-25', durationHours: 8, cost: 0, participantIds: ['e9', 'e11', 'e13', 'e15'], status: 'Planned' },
  { id: 'tr4', tenantId: T, title: 'Slope Stability with FEM', provider: 'Rocscience Partner', competencyId: 'cp3', startDate: '2026-11-18', durationHours: 24, cost: 21_000_000, participantIds: ['e11', 'e15'], status: 'Ongoing' },
  { id: 'tr5', tenantId: T, title: 'HSE Mine Site Induction Refresher', provider: 'Internal', competencyId: 'cp13', startDate: '2026-12-08', durationHours: 4, cost: 0, participantIds: ['e9', 'e10', 'e12', 'e13', 'e15', 'e18'], status: 'Planned' },
]

/* ───────────────────────── Approvals (generic engine) ───────────────────────── */
export const approvals: Approval[] = [
  { id: 'ap1', tenantId: T, entityType: 'budget', entityId: 'bg7', projectId: 'p6', title: 'Budget v1 — Coal Quality & Reserve Audit', amount: 620_000_000, requestedById: 'e5', requestedAt: '2026-11-12T10:00:00', status: 'Pending', steps: [{ role: 'Finance', label: 'Financial review', status: 'Pending' }, { role: 'Director', label: 'Final approval', status: 'Waiting' }] },
  { id: 'ap2', tenantId: T, entityType: 'expense', entityId: 'ex11', projectId: 'p1', title: 'EXP — Flights for alternative pit site check', amount: 8_500_000, requestedById: 'e9', requestedAt: '2026-11-19T15:20:00', status: 'Pending', steps: [{ role: 'Project Manager', label: 'PM approval', status: 'Approved', decidedBy: 'Andi Pratama', decidedAt: '2026-11-20T09:00:00' }, { role: 'Finance', label: 'Finance approval (> Rp2 jt)', status: 'Pending' }] },
  { id: 'ap3', tenantId: T, entityType: 'expense', entityId: 'ex12', projectId: 'p1', title: 'EXP — Independent peer review (out of budget)', amount: 14_000_000, requestedById: 'e5', requestedAt: '2026-11-20T11:00:00', status: 'Pending', description: 'Out-of-budget expense requires Finance and Director approval.', steps: [{ role: 'Finance', label: 'Finance approval', status: 'Approved', decidedBy: 'Dewi Lestari', decidedAt: '2026-11-21T10:15:00' }, { role: 'Director', label: 'Director approval (out of budget)', status: 'Pending' }] },
  { id: 'ap4', tenantId: T, entityType: 'invoice', entityId: 'inv3', projectId: 'p1', title: 'Invoice T3 — Mine Plan FS (30%)', amount: 333_000_000, requestedById: 'e14', requestedAt: '2026-11-16T09:00:00', status: 'Pending', steps: [{ role: 'Project Manager', label: 'Verify milestone', status: 'Approved', decidedBy: 'Andi Pratama', decidedAt: '2026-11-16T13:00:00' }, { role: 'Finance', label: 'Validate invoice', status: 'Approved', decidedBy: 'Dewi Lestari', decidedAt: '2026-11-17T10:00:00' }, { role: 'Director', label: 'Approve invoice', status: 'Pending' }] },
  { id: 'ap5', tenantId: T, entityType: 'resourceRequest', entityId: 'rr1', projectId: 'p2', title: 'Resource request — Senior Consultant 50% (Nickel JORC)', requestedById: 'e7', requestedAt: '2026-11-18T08:30:00', status: 'Pending', steps: [{ role: 'Department Head', label: 'Review availability', status: 'Pending' }, { role: 'Director', label: 'Confirm assignment', status: 'Waiting' }] },
  { id: 'ap6', tenantId: T, entityType: 'changeRequest', entityId: 'cr2', projectId: 'p2', title: 'CR-2026-018-01 — 15 additional infill holes', amount: 120_000_000, requestedById: 'e7', requestedAt: '2026-11-20T14:00:00', status: 'Pending', steps: [{ role: 'Finance', label: 'Cost impact review', status: 'Pending' }, { role: 'Director', label: 'Approve change', status: 'Waiting' }] },
  { id: 'ap7', tenantId: T, entityType: 'expense', entityId: 'ex13', projectId: 'p1', title: 'EXP — Courier of core samples', amount: 1_250_000, requestedById: 'e13', requestedAt: '2026-11-21T16:00:00', status: 'Pending', steps: [{ role: 'Project Manager', label: 'PM approval (≤ Rp2 jt)', status: 'Pending' }] },
  { id: 'ap8', tenantId: T, entityType: 'budget', entityId: 'bg2', projectId: 'p1', title: 'Budget v2 (revision) — Mine Plan FS', amount: 700_000_000, requestedById: 'e5', requestedAt: '2026-08-12T09:00:00', status: 'Approved', steps: [{ role: 'Finance', label: 'Financial review', status: 'Approved', decidedBy: 'Dewi Lestari', decidedAt: '2026-08-13T10:00:00' }, { role: 'Director', label: 'Final approval', status: 'Approved', decidedBy: 'Budi Santoso', decidedAt: '2026-08-14T15:00:00' }] },
]

/* ───────────────────────── Workspace admin ───────────────────────── */
const roleOf: Record<string, WorkspaceUser['roles']> = {
  e1: ['Director'], e2: ['Department Head', 'Project Manager'], e3: ['HR'], e4: ['Finance'], e5: ['Project Manager'], e6: ['Business Development'],
  e7: ['Project Manager'], e8: ['Department Head', 'Employee'], e9: ['Department Head', 'Employee'], e11: ['Department Head', 'Employee'], e14: ['Finance'], e16: ['HR'], e17: ['Workspace Admin'],
}
export const workspaceUsers: WorkspaceUser[] = employees.map((e, i) => ({
  id: `wu-${e.id}`, tenantId: T, employeeId: e.id, name: e.name, email: e.email, roles: roleOf[e.id] ?? ['Employee'],
  status: e.id === 'e18' ? 'Invited' : 'Active', lastActive: d(addDays(parseISO(TODAY), -(i % 4))),
}))

export const workspaceSettings: WorkspaceSettings[] = [
  {
    id: 'ws-t1', tenantId: T, templateId: 'tpl-consulting', companyName: 'PT Alpha Consulting', legalName: 'PT Alpha Konsultan Indonesia', industry: 'Mining Consulting',
    address: 'Jl. TB Simatupang Kav. 18, Jakarta Selatan 12430', npwp: '01.234.567.8-012.000', currency: 'IDR', timezone: 'Asia/Jakarta (WIB)',
    fiscalYearStart: 'January', evaluationCycle: 'Monthly', allocationAvailableMax: 79, allocationOptimalMax: 100,
    expenseLevel1: 2_000_000, expenseLevel2: 10_000_000, overheadMethod: 'Working Hours', revenueRecognition: 'Percentage of Completion',
    timesheetPolicy: 'Daily entry, weekly submission every Friday; PM approval by Monday 12:00.', defaultTaxRate: 11,
  },
]

export const auditLogs: AuditLog[] = [
  { id: 'al1', tenantId: T, actor: 'Dewi Lestari', action: 'Approved (Finance)', entity: 'Expense EXP-2611-012', at: '2026-11-21T10:15:00' },
  { id: 'al2', tenantId: T, actor: 'Yusuf Hidayat', action: 'Submitted change request', entity: 'CR-2026-018-01', at: '2026-11-20T14:00:00' },
  { id: 'al3', tenantId: T, actor: 'Andi Pratama', action: 'Verified billing milestone', entity: 'Invoice T3 — PRJ-2026-014', at: '2026-11-16T13:00:00' },
  { id: 'al4', tenantId: T, actor: 'Rina Kusuma', action: 'Opened evaluation period', entity: 'November 2026', at: '2026-11-01T08:00:00' },
  { id: 'al5', tenantId: T, actor: 'Fajar Nugroho', action: 'Invited user', entity: 'Taufik Rahman', at: '2026-11-03T10:20:00' },
  { id: 'al6', actor: 'Arya Wiratama', action: 'Activated subscription', entity: 'PT Omicron Technical Advisory (trial)', at: '2026-11-10T09:00:00' },
  { id: 'al7', actor: 'Ayu Kartini', action: 'Suspended tenant', entity: 'PT Nu Financial Advisory', at: '2026-10-15T11:00:00' },
  { id: 'al8', actor: 'Rafi Hakim', action: 'Moved opportunity to Commercial Negotiation', entity: 'PT Omicron Technical Advisory', at: '2026-11-21T15:30:00' },
]
