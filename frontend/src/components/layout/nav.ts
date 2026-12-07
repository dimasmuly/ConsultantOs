import {
  Activity,
  BadgeDollarSign,
  BarChart3,
  Blocks,
  Briefcase,
  Building2,
  CalendarClock,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  Coins,
  CreditCard,
  FileBarChart,
  FileSignature,
  FileText,
  FolderKanban,
  Gauge,
  GitPullRequestArrow,
  GraduationCap,
  HandCoins,
  HeartPulse,
  Inbox,
  KanbanSquare,
  Landmark,
  LayoutDashboard,
  LayoutTemplate,
  LifeBuoy,
  ListChecks,
  MessagesSquare,
  Network,
  PackageCheck,
  PieChart,
  Receipt,
  Rocket,
  Scale,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  UserCog,
  Users,
  UsersRound,
  Wallet,
  Workflow,
  type LucideIcon,
} from 'lucide-react'
import type { ProviderRole, WorkspaceRole } from '@/lib/types'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  roles?: (WorkspaceRole | ProviderRole)[]
  exact?: boolean
  /** SaaS module (from the subscription plan) that this menu belongs to */
  module?: string
  /** Core menu: always on, cannot be switched off by the workspace */
  locked?: boolean
}
export interface NavGroup {
  label: string
  items: NavItem[]
}

const D: WorkspaceRole = 'Director'
const HR: WorkspaceRole = 'HR'
const DH: WorkspaceRole = 'Department Head'
const PM: WorkspaceRole = 'Project Manager'
const FIN: WorkspaceRole = 'Finance'
const BD: WorkspaceRole = 'Business Development'
const EMP: WorkspaceRole = 'Employee'
const ADM: WorkspaceRole = 'Workspace Admin'

export const WORKSPACE_NAV: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Executive Dashboard', to: '/app', icon: LayoutDashboard, exact: true, roles: [D, HR, DH, PM, FIN, BD, ADM] , locked: true },
      { label: 'My Work', to: '/app/me', icon: CheckSquare , locked: true },
      { label: 'Approvals', to: '/app/approvals', icon: Inbox, roles: [D, FIN, PM, DH, HR] , locked: true },
    ],
  },
  {
    label: 'People Performance',
    items: [
      { label: 'Employees', to: '/app/people/employees', icon: Users, roles: [D, HR, DH, ADM] , module: 'm-people' },
      { label: 'Organization', to: '/app/people/organization', icon: Network , module: 'm-people' },
      { label: 'Positions & Job Desc.', to: '/app/people/positions', icon: Briefcase, roles: [D, HR, DH, EMP, ADM] , module: 'm-people' },
      { label: 'KPI Management', to: '/app/people/kpi', icon: Target, roles: [D, HR, DH] , module: 'm-kpi' },
      { label: 'OKR', to: '/app/people/okr', icon: TrendingUp , module: 'm-kpi' },
      { label: 'Performance Evaluation', to: '/app/people/evaluations', icon: ClipboardCheck , module: 'm-eval' },
      { label: 'Competencies', to: '/app/people/competencies', icon: Sparkles, roles: [D, HR, DH, EMP] , module: 'm-people' },
      { label: 'Training & Development', to: '/app/people/training', icon: GraduationCap , module: 'm-people' },
      { label: 'Employee Workload', to: '/app/people/workload', icon: Gauge, roles: [D, HR, DH, PM] , module: 'm-resource' },
      { label: 'Performance Reports', to: '/app/people/reports', icon: FileBarChart, roles: [D, HR, DH] , module: 'm-eval' },
    ],
  },
  {
    label: 'Project Performance',
    items: [
      { label: 'Project Portfolio', to: '/app/projects', icon: FolderKanban, exact: true, roles: [D, DH, PM, FIN, BD, EMP] , module: 'm-project' },
      { label: 'Clients', to: '/app/projects/clients', icon: Building2, roles: [D, PM, BD, FIN] , module: 'm-project' },
      { label: 'Contracts', to: '/app/projects/contracts', icon: FileSignature, roles: [D, PM, BD, FIN] , module: 'm-project' },
      { label: 'Resource Planning', to: '/app/projects/resources', icon: UsersRound, roles: [D, DH, PM] , module: 'm-resource' },
      { label: 'Timesheets', to: '/app/projects/timesheets', icon: Timer , module: 'm-project' },
      { label: 'Deliverables', to: '/app/projects/deliverables', icon: PackageCheck, roles: [D, DH, PM, EMP] , module: 'm-project' },
      { label: 'Client Communication', to: '/app/projects/communications', icon: MessagesSquare, roles: [D, PM, BD, EMP] , module: 'm-project' },
      { label: 'Risks & Issues', to: '/app/projects/risks', icon: ShieldAlert, roles: [D, DH, PM] , module: 'm-project' },
      { label: 'Change Requests', to: '/app/projects/change-requests', icon: GitPullRequestArrow, roles: [D, PM, FIN] , module: 'm-project' },
      { label: 'Project Reports', to: '/app/projects/reports', icon: BarChart3, roles: [D, DH, PM] , module: 'm-report' },
    ],
  },
  {
    label: 'Business Performance',
    items: [
      { label: 'Financial Overview', to: '/app/finance', icon: Landmark, exact: true, roles: [D, FIN] , module: 'm-overview' },
      { label: 'Contract & Revenue', to: '/app/finance/revenue', icon: TrendingUp, roles: [D, FIN] , module: 'm-finance' },
      { label: 'Project Budgets', to: '/app/finance/budgets', icon: Wallet, roles: [D, FIN, PM] , module: 'm-finance' },
      { label: 'Expenses', to: '/app/finance/expenses', icon: Receipt , module: 'm-finance' },
      { label: 'Cost Management', to: '/app/finance/costs', icon: Coins, roles: [D, FIN] , module: 'm-finance' },
      { label: 'Labor Cost', to: '/app/finance/labor', icon: CalendarClock, roles: [D, FIN] , module: 'm-finance' },
      { label: 'Invoices', to: '/app/finance/invoices', icon: FileText, roles: [D, FIN, PM] , module: 'm-finance' },
      { label: 'Payments', to: '/app/finance/payments', icon: HandCoins, roles: [D, FIN] , module: 'm-finance' },
      { label: 'Accounts Receivable', to: '/app/finance/receivables', icon: Scale, roles: [D, FIN] , module: 'm-finance' },
      { label: 'Profitability', to: '/app/finance/profitability', icon: PieChart, roles: [D, FIN, DH] , module: 'm-profit' },
      { label: 'Overhead Allocation', to: '/app/finance/overhead', icon: Workflow, roles: [D, FIN] , module: 'm-profit' },
      { label: 'Business Development', to: '/app/finance/bizdev', icon: KanbanSquare, roles: [D, BD] , module: 'm-overview' },
      { label: 'Financial Reports', to: '/app/finance/reports', icon: FileBarChart, roles: [D, FIN] , module: 'm-report' },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { label: 'Company Profile', to: '/app/settings/company', icon: Building2, roles: [ADM, D] , locked: true },
      { label: 'Modules & Customization', to: '/app/settings/modules', icon: Blocks, roles: [ADM, D], locked: true },
      { label: 'Users & Roles', to: '/app/settings/users', icon: UserCog, roles: [ADM, D] , locked: true },
      { label: 'Business Policies', to: '/app/settings/policies', icon: Settings2, roles: [ADM, D, FIN, HR] , locked: true },
      { label: 'Subscription & Billing', to: '/app/settings/subscription', icon: CreditCard, roles: [ADM, D] , locked: true },
      { label: 'Help & Support', to: '/app/settings/support', icon: LifeBuoy , locked: true },
    ],
  },
]

export const PROVIDER_NAV: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { label: 'SaaS Dashboard', to: '/provider', icon: LayoutDashboard, exact: true },
      { label: 'SaaS Analytics', to: '/provider/analytics', icon: Activity },
    ],
  },
  {
    label: 'Customers',
    items: [
      { label: 'Customers', to: '/provider/customers', icon: Building2 },
      { label: 'Tenants', to: '/provider/tenants', icon: ShieldCheck },
      { label: 'Onboarding', to: '/provider/onboarding', icon: Rocket },
      { label: 'Industry Templates', to: '/provider/templates', icon: LayoutTemplate },
    ],
  },
  {
    label: 'Revenue',
    items: [
      { label: 'Subscriptions', to: '/provider/subscriptions', icon: ListChecks },
      { label: 'Plans & Pricing', to: '/provider/plans', icon: BadgeDollarSign },
      { label: 'Billing', to: '/provider/billing', icon: FileText },
      { label: 'Payments', to: '/provider/payments', icon: HandCoins },
    ],
  },
  {
    label: 'Growth & Service',
    items: [
      { label: 'B2B Sales & CRM', to: '/provider/sales', icon: KanbanSquare },
      { label: 'Customer Success', to: '/provider/success', icon: HeartPulse },
      { label: 'Customer Support', to: '/provider/support', icon: LifeBuoy },
    ],
  },
  {
    label: 'Administration',
    items: [{ label: 'SaaS Administration', to: '/provider/admin', icon: ClipboardList }],
  },
]
