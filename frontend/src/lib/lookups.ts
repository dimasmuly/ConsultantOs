import { useList } from './api'

/** Common id → label maps used by most workspace pages. */
export function useNames() {
  const employees = useList('employees').data
  const projects = useList('projects').data
  const clients = useList('clients').data
  const departments = useList('departments').data
  const positions = useList('positions').data
  const costCategories = useList('costCategories').data
  const contracts = useList('contracts').data
  const kpis = useList('kpiDefinitions').data
  const competencies = useList('competencies').data

  const m = <T extends { id: string }>(rows: T[], f: (r: T) => string) => {
    const map = new Map<string, string>()
    for (const r of rows) map.set(r.id, f(r))
    return (id?: string) => (id ? (map.get(id) ?? (id === 'internal' ? 'Internal / non-billable' : '—')) : '—')
  }

  return {
    employee: m(employees, (r) => r.name),
    project: m(projects, (r) => r.name),
    projectCode: m(projects, (r) => r.code),
    client: m(clients, (r) => r.name),
    department: m(departments, (r) => r.name),
    position: m(positions, (r) => r.title),
    category: m(costCategories, (r) => r.name),
    contract: m(contracts, (r) => r.number),
    kpi: m(kpis, (r) => r.name),
    competency: m(competencies, (r) => r.name),
    options: {
      employees: employees.map((e) => ({ value: e.id, label: e.name })),
      projects: projects.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` })),
      clients: clients.map((c) => ({ value: c.id, label: c.name })),
      departments: departments.map((d) => ({ value: d.id, label: d.name })),
      positions: positions.map((p) => ({ value: p.id, label: p.title })),
      categories: costCategories.map((c) => ({ value: c.id, label: c.name })),
      contracts: contracts.map((c) => ({ value: c.id, label: `${c.number} — ${c.title}` })),
      kpis: kpis.map((k) => ({ value: k.id, label: k.name })),
      competencies: competencies.map((c) => ({ value: c.id, label: c.name })),
    },
  }
}

export function useFinanceCtx() {
  return {
    projects: useList('projects').data,
    contracts: useList('contracts').data,
    budgets: useList('budgets').data,
    expenses: useList('expenses').data,
    timesheets: useList('timesheets').data,
    employees: useList('employees').data,
    invoices: useList('invoices').data,
    payments: useList('payments').data,
    revenue: useList('revenueRecognitions').data,
    overheadPools: useList('overheadPools').data,
    members: useList('projectMembers').data,
    costCategories: useList('costCategories').data,
  }
}

export function useSettings() {
  return useList('workspaceSettings').data[0]
}
