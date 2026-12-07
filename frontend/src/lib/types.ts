// Domain types — mirror the ERD mapping. When the Go API is ready these
// should be replaced by types generated from the OpenAPI spec (orval).

export type ID = string

/* ───────────────────────── Platform / Roles ───────────────────────── */

export type WorkspaceRole =
  | 'Director'
  | 'HR'
  | 'Department Head'
  | 'Project Manager'
  | 'Finance'
  | 'Business Development'
  | 'Employee'
  | 'Workspace Admin'

export const WORKSPACE_ROLES: WorkspaceRole[] = [
  'Director',
  'HR',
  'Department Head',
  'Project Manager',
  'Finance',
  'Business Development',
  'Employee',
  'Workspace Admin',
]

export type ProviderRole = 'SaaS Admin' | 'Sales' | 'Customer Success' | 'Support' | 'SaaS Finance'

export interface ApprovalStep {
  role: WorkspaceRole
  label: string
  status: 'Pending' | 'Approved' | 'Rejected' | 'Waiting'
  decidedBy?: string
  decidedAt?: string
  note?: string
}

export type ApprovalEntity =
  | 'budget'
  | 'expense'
  | 'invoice'
  | 'resourceRequest'
  | 'changeRequest'
  | 'timesheet'

export interface Approval {
  id: ID
  tenantId: ID
  entityType: ApprovalEntity
  entityId: ID
  title: string
  description?: string
  amount?: number
  projectId?: ID
  requestedById: ID
  requestedAt: string
  status: 'Pending' | 'Approved' | 'Rejected'
  steps: ApprovalStep[]
}

export interface AuditLog {
  id: ID
  tenantId?: ID
  actor: string
  action: string
  entity: string
  at: string
}

/* ───────────────────────── SaaS Provider ───────────────────────── */

export type CustomerStatus =
  | 'Prospect'
  | 'Registered'
  | 'Trial'
  | 'Active'
  | 'Past Due'
  | 'Suspended'
  | 'Cancelled'

export interface SaasModule {
  id: ID
  code: string
  name: string
  domain: 'People' | 'Project' | 'Business' | 'Platform'
}

export interface Plan {
  id: ID
  code: string
  name: string
  target: string
  monthlyPrice: number
  annualPrice: number
  userLimit: number
  moduleIds: ID[]
  active: boolean
  isCustom?: boolean
}

export interface SaasCustomer {
  id: ID
  companyName: string
  legalName: string
  industry: string
  companySize: string
  address: string
  primaryContact: string
  email: string
  phone: string
  acquisitionSource: string
  accountManager: string
  status: CustomerStatus
  registeredAt: string
  verified: boolean
}

export interface Tenant {
  id: ID
  customerId: ID
  name: string
  slug: string
  adminName: string
  adminEmail: string
  planId: ID
  activeUsers: number
  enabledModuleIds: ID[]
  activatedAt: string
  status: 'Provisioning' | 'Active' | 'Suspended' | 'Deactivated'
  dataRegion: string
}

export interface Subscription {
  id: ID
  customerId: ID
  tenantId: ID
  planId: ID
  billingCycle: 'Monthly' | 'Annual'
  startDate: string
  renewalDate: string
  endDate?: string
  amount: number
  discount: number
  status: 'Trial' | 'Active' | 'Past Due' | 'Suspended' | 'Cancelled'
  paymentStatus: 'Paid' | 'Unpaid' | 'Overdue' | 'N/A'
  trialEndsAt?: string
}

export interface SubscriptionEvent {
  id: ID
  subscriptionId: ID
  customerId: ID
  type:
    | 'Activated'
    | 'Trial Started'
    | 'Upgrade'
    | 'Downgrade'
    | 'Renewal'
    | 'Suspension'
    | 'Reactivation'
    | 'Cancellation'
  fromPlanId?: ID
  toPlanId?: ID
  date: string
  note?: string
}

export interface SaasInvoice {
  id: ID
  number: string
  customerId: ID
  subscriptionId?: ID
  type: 'Subscription' | 'Renewal' | 'Additional Service'
  description: string
  period: string
  issueDate: string
  dueDate: string
  amount: number
  discount: number
  tax: number
  status: 'Draft' | 'Issued' | 'Paid' | 'Overdue' | 'Void' | 'Refunded'
}

export interface SaasPayment {
  id: ID
  invoiceId: ID
  customerId: ID
  date: string
  amount: number
  method: string
  reference: string
  status: 'Confirmed' | 'Pending' | 'Refunded'
}

export type SalesStage =
  | 'Lead Generation'
  | 'Lead Qualification'
  | 'Discovery Meeting'
  | 'Product Demonstration'
  | 'Business Needs Assessment'
  | 'Proposal Submission'
  | 'Commercial Negotiation'
  | 'Contract Approval'
  | 'Subscription Activation'
  | 'Customer Onboarding'
  | 'Lost'

export interface SaasOpportunity {
  id: ID
  company: string
  contactPerson: string
  industry: string
  companySize: string
  businessNeeds: string
  planId: ID
  estimatedValue: number
  salesOwner: string
  stage: SalesStage
  expectedClose: string
  nextAction: string
  notes: string
  source: string
}

export interface OnboardingStep {
  key: string
  label: string
  done: boolean
  doneAt?: string
}

export interface Onboarding {
  id: ID
  customerId: ID
  tenantId?: ID
  owner: string
  startedAt: string
  targetGoLive: string
  steps: OnboardingStep[]
}

export interface TicketMessage {
  author: string
  from: 'customer' | 'staff'
  body: string
  at: string
}

export interface SupportTicket {
  id: ID
  number: string
  customerId: ID
  subject: string
  category: 'Customer Issue' | 'Product Guidance' | 'Feature Request' | 'Customer Feedback' | 'Billing'
  priority: 'Low' | 'Medium' | 'High' | 'Urgent'
  status: 'Open' | 'In Progress' | 'Waiting for Customer' | 'Resolved' | 'Closed'
  assignee: string
  reporter: string
  createdAt: string
  updatedAt: string
  messages: TicketMessage[]
}

export interface CustomerHealth {
  id: ID
  customerId: ID
  score: number
  adoption: number
  engagement: number
  csat: number
  churnRisk: 'Low' | 'Medium' | 'High'
  lastAccountReview: string
  nextAction: string
}

export interface PlatformUser {
  id: ID
  name: string
  email: string
  role: ProviderRole
  status: 'Active' | 'Inactive'
  lastActive: string
}

export interface MarketingSpend {
  id: ID
  month: string // yyyy-MM
  amount: number
  channel: string
}

/* ───────────────────────── People Performance ───────────────────────── */

export interface Department {
  id: ID
  tenantId: ID
  name: string
  code: string
  parentId?: ID
  headId?: ID
  function: string
}

export interface Position {
  id: ID
  tenantId: ID
  title: string
  departmentId: ID
  reportsToId?: ID
  level: 'Executive' | 'Manager' | 'Lead' | 'Senior' | 'Staff' | 'Junior'
  purpose: string
  responsibilities: string[]
  authorities: string[]
  competencyIds: ID[]
  relations: string
}

export interface Employee {
  id: ID
  tenantId: ID
  employeeNo: string
  name: string
  email: string
  phone: string
  departmentId: ID
  positionId: ID
  managerId?: ID
  joinDate: string
  employmentType: 'Permanent' | 'Contract' | 'Intern'
  status: 'Active' | 'On Leave' | 'Resigned'
  hourlyCostRate: number
}

export interface Competency {
  id: ID
  tenantId: ID
  name: string
  category: 'Technical' | 'Managerial' | 'Behavioral'
  description: string
}

export interface EmployeeCompetency {
  id: ID
  tenantId: ID
  employeeId: ID
  competencyId: ID
  level: number
  target: number
  assessedAt: string
}

export interface KpiDefinition {
  id: ID
  tenantId: ID
  name: string
  category: 'People' | 'Project' | 'Business' | 'Behavioral'
  unit: '%' | 'Score' | 'Count' | 'IDR' | 'Days' | 'Hours'
  direction: 'Higher is better' | 'Lower is better'
  source: 'Manual' | 'Timesheet' | 'Project' | 'Finance'
  description: string
}

export interface PositionKpi {
  id: ID
  tenantId: ID
  positionId: ID
  kpiId: ID
  weight: number
  target: number
}

export interface EvaluationPeriod {
  id: ID
  tenantId: ID
  name: string
  startDate: string
  endDate: string
  status: 'Draft' | 'Open' | 'In Review' | 'Validated' | 'Published'
}

export interface EvaluationItem {
  kpiId: ID
  weight: number
  target: number
  actual?: number
  selfScore?: number
  managerScore?: number
  evidence?: string
}

export interface ProjectFeedback {
  projectId: ID
  pmId: ID
  rating: number
  notes: string
}

export type EvaluationStatus =
  | 'Not Started'
  | 'Submitted'
  | 'Manager Reviewed'
  | 'HR Validated'
  | 'Published'

export interface Evaluation {
  id: ID
  tenantId: ID
  periodId: ID
  employeeId: ID
  evaluatorId?: ID
  status: EvaluationStatus
  items: EvaluationItem[]
  projectFeedback: ProjectFeedback[]
  finalScore?: number
  managerNote?: string
}

export interface KeyResult {
  title: string
  target: number
  current: number
  unit: string
}

export interface Objective {
  id: ID
  tenantId: ID
  title: string
  level: 'Company' | 'Department' | 'Individual'
  ownerId: ID
  departmentId?: ID
  period: string
  status: 'On Track' | 'At Risk' | 'Off Track' | 'Done'
  keyResults: KeyResult[]
}

export interface Training {
  id: ID
  tenantId: ID
  title: string
  provider: string
  competencyId?: ID
  startDate: string
  durationHours: number
  cost: number
  participantIds: ID[]
  status: 'Planned' | 'Ongoing' | 'Completed' | 'Cancelled'
}

/* ───────────────────────── Project Performance ───────────────────────── */

export interface Client {
  id: ID
  tenantId: ID
  name: string
  industry: string
  address: string
  contactName: string
  contactEmail: string
  phone: string
  status: 'Active' | 'Prospect' | 'Inactive'
}

export interface BillingTerm {
  id: ID
  term: string
  description: string
  milestoneId?: ID
  percentage: number
  amount: number
  plannedDate: string
}

export interface Contract {
  id: ID
  tenantId: ID
  number: string
  title: string
  clientId: ID
  value: number
  currency: 'IDR' | 'USD'
  signDate: string
  startDate: string
  endDate: string
  scope: string
  paymentTerms: string
  status: 'Draft' | 'Active' | 'Completed' | 'Terminated'
  billingSchedule: BillingTerm[]
}

export type ProjectStatus =
  | 'Draft'
  | 'Proposed'
  | 'Approved'
  | 'Planning'
  | 'In Progress'
  | 'On Hold'
  | 'Under Review'
  | 'Completed'
  | 'Closed'
  | 'Cancelled'

export const PROJECT_STATUSES: ProjectStatus[] = [
  'Draft',
  'Proposed',
  'Approved',
  'Planning',
  'In Progress',
  'On Hold',
  'Under Review',
  'Completed',
  'Closed',
  'Cancelled',
]

export interface Project {
  id: ID
  tenantId: ID
  code: string
  name: string
  clientId: ID
  contractId?: ID
  category: string
  pmId: ID
  sponsorId?: ID
  startDate: string
  endDate: string
  status: ProjectStatus
  scope: string
  progress: number
  priority: 'Low' | 'Medium' | 'High'
  lifecycleStage: number // 1..8 per PRD 5.3
  /** Property development: site location and number of units */
  location?: string
  units?: number
}

export interface Phase {
  id: ID
  tenantId: ID
  projectId: ID
  name: string
  order: number
  startDate: string
  endDate: string
}

export interface Milestone {
  id: ID
  tenantId: ID
  projectId: ID
  phaseId: ID
  name: string
  dueDate: string
  status: 'Not Started' | 'In Progress' | 'Completed' | 'Delayed'
  billable: boolean
}

export interface Task {
  id: ID
  tenantId: ID
  projectId: ID
  milestoneId: ID
  parentId?: ID
  title: string
  assigneeId?: ID
  status: 'To Do' | 'In Progress' | 'In Review' | 'Done' | 'Blocked'
  priority: 'Low' | 'Medium' | 'High'
  dueDate: string
  estimateHours: number
}

export interface ProjectMember {
  id: ID
  tenantId: ID
  projectId: ID
  employeeId: ID
  /** Project Sponsor / Project Manager, or one of the workspace's configurable team roles */
  role: string
  allocation: number
  startDate: string
  endDate: string
}

export interface ResourceRequest {
  id: ID
  tenantId: ID
  projectId: ID
  requestedById: ID
  role: ProjectMember['role']
  competencyId?: ID
  allocation: number
  startDate: string
  endDate: string
  candidateId?: ID
  status: 'Draft' | 'Pending Review' | 'Approved' | 'Rejected' | 'Accepted'
  note: string
}

export interface TimesheetEntry {
  id: ID
  tenantId: ID
  employeeId: ID
  projectId: ID
  taskId?: ID
  date: string
  hours: number
  description: string
  status: 'Draft' | 'Submitted' | 'Approved' | 'Rejected'
}

export type DeliverableStatus =
  | 'Draft'
  | 'Internal Review'
  | 'Revision Required'
  | 'Approved Internally'
  | 'Submitted to Client'
  | 'Client Revision Required'
  | 'Accepted'
  | 'Rejected'

export const DELIVERABLE_STATUSES: DeliverableStatus[] = [
  'Draft',
  'Internal Review',
  'Revision Required',
  'Approved Internally',
  'Submitted to Client',
  'Client Revision Required',
  'Accepted',
  'Rejected',
]

export interface DeliverableVersion {
  version: string
  note: string
  at: string
  by: string
}

export interface Deliverable {
  id: ID
  tenantId: ID
  projectId: ID
  milestoneId?: ID
  name: string
  type: string
  picId: ID
  reviewerId: ID
  targetDate: string
  version: string
  status: DeliverableStatus
  feedback: string
  clientAcceptedAt?: string
  history: DeliverableVersion[]
}

export interface ActionItem {
  text: string
  picId?: ID
  dueDate?: string
  done: boolean
}

export interface Communication {
  id: ID
  tenantId: ID
  projectId: ID
  type:
    | 'Meeting'
    | 'Meeting Minutes'
    | 'Client Discussion'
    | 'Client Feedback'
    | 'Request for Information'
    | 'Change Request'
    | 'Client Approval'
  date: string
  title: string
  summary: string
  participants: string
  recordedById: ID
  actionItems: ActionItem[]
}

export interface RiskIssue {
  id: ID
  tenantId: ID
  projectId: ID
  kind: 'Risk' | 'Issue'
  title: string
  description: string
  category: 'Schedule' | 'Cost' | 'Scope' | 'Resource' | 'Quality' | 'Safety' | 'Client'
  impact: 1 | 2 | 3 | 4 | 5
  likelihood: 1 | 2 | 3 | 4 | 5
  mitigation: string
  picId: ID
  targetDate: string
  status: 'Open' | 'Mitigating' | 'Monitoring' | 'Closed'
}

export interface ChangeRequest {
  id: ID
  tenantId: ID
  projectId: ID
  number: string
  title: string
  description: string
  reason: string
  requestedById: ID
  date: string
  costImpact: number
  scheduleImpactDays: number
  resourceImpact: string
  status: 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Implemented'
  history: { at: string; by: string; action: string }[]
}

/* ───────────────────────── Business Performance ───────────────────────── */

export interface CostCategory {
  id: ID
  tenantId: ID
  code: string
  name: string
  description: string
}

export interface BudgetLine {
  categoryId: ID
  amount: number
  picId?: ID
  note?: string
}

export interface Budget {
  id: ID
  tenantId: ID
  projectId: ID
  version: number
  status: 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Superseded'
  isActive: boolean
  preparedById: ID
  preparedAt: string
  approvedAt?: string
  reason: string
  lines: BudgetLine[]
}

export interface Expense {
  id: ID
  tenantId: ID
  number: string
  projectId: ID
  categoryId: ID
  submittedById: ID
  date: string
  amount: number
  description: string
  hasReceipt: boolean
  outOfBudget: boolean
  emergency: boolean
  status: 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Returned' | 'Paid'
}

export interface InvoiceItem {
  description: string
  amount: number
}

export type InvoiceStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Sent'
  | 'Partially Paid'
  | 'Paid'
  | 'Overdue'
  | 'Cancelled'

export interface Invoice {
  id: ID
  tenantId: ID
  number: string
  clientId: ID
  contractId: ID
  projectId: ID
  billingTermId?: ID
  issueDate: string
  dueDate: string
  items: InvoiceItem[]
  taxRate: number
  status: InvoiceStatus
  notes: string
}

export interface Payment {
  id: ID
  tenantId: ID
  invoiceId: ID
  clientId: ID
  date: string
  amount: number
  method: 'Bank Transfer' | 'Virtual Account' | 'Giro' | 'Cash'
  reference: string
}

export interface RevenueRecognition {
  id: ID
  tenantId: ID
  projectId: ID
  period: string // yyyy-MM
  amount: number
  basis: 'Milestone' | 'Percentage of Completion'
  note: string
}

export interface OverheadPool {
  id: ID
  tenantId: ID
  period: string // yyyy-MM
  name: string
  amount: number
  method: 'Working Hours' | 'Headcount' | 'Project Value' | 'Direct Cost' | 'Fixed' | 'Manual'
  status: 'Draft' | 'Allocated'
}

export interface BdLead {
  id: ID
  tenantId: ID
  company: string
  contact: string
  industry: string
  service: string
  source: string
  estimatedValue: number
  probability: number
  stage: 'Lead' | 'Prospect' | 'Qualified' | 'Proposal' | 'Negotiation' | 'Won' | 'Lost'
  ownerId: ID
  expectedClose: string
  nextAction: string
}

export interface Proposal {
  id: ID
  tenantId: ID
  leadId: ID
  number: string
  title: string
  value: number
  version: number
  submittedAt: string
  status: 'Draft' | 'Submitted' | 'Revised' | 'Accepted' | 'Rejected'
}

export interface WorkspaceUser {
  id: ID
  tenantId: ID
  employeeId?: ID
  name: string
  email: string
  roles: WorkspaceRole[]
  status: 'Active' | 'Invited' | 'Disabled'
  lastActive: string
}

/** @deprecated legacy field kept for stored demo data; superseded by industry templates. */
export type Vertical = 'consulting' | 'property'

/**
 * Industry template (provider-managed data, not code): the starting configuration
 * a new workspace gets — which menus are on, terminology and initial master data.
 */
export interface IndustryTemplate {
  id: ID
  name: string
  description: string
  active: boolean
  /** Menu paths switched off by default */
  disabledFeatures: string[]
  lifecycle: string[]
  projectCategories: string[]
  teamRoles: string[]
  /** Extra project attributes */
  projectLocation: boolean
  projectUnits: boolean
  /** Initial master data created when the template is applied */
  costCategories: string[]
  departments: string[]
}

export interface WorkspaceSettings {
  id: ID
  tenantId: ID
  vertical?: Vertical
  /** Industry template this workspace started from. Fields below left undefined inherit from it. */
  templateId?: ID
  disabledFeatures?: string[]
  lifecycle?: string[]
  projectCategories?: string[]
  teamRoles?: string[]
  projectLocation?: boolean
  projectUnits?: boolean
  /** Role access per menu path, overriding the default permission map */
  roleAccess?: Record<string, WorkspaceRole[]>
  companyName: string
  legalName: string
  industry: string
  address: string
  npwp: string
  currency: 'IDR' | 'USD'
  timezone: string
  fiscalYearStart: string
  evaluationCycle: 'Monthly' | 'Quarterly' | 'Semi-Annual' | 'Annual'
  allocationAvailableMax: number
  allocationOptimalMax: number
  expenseLevel1: number
  expenseLevel2: number
  overheadMethod: OverheadPool['method']
  revenueRecognition: RevenueRecognition['basis']
  timesheetPolicy: string
  defaultTaxRate: number
}
