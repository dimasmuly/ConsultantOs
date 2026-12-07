import { createFileRoute, Link } from '@tanstack/react-router'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CrudTable } from '@/components/common/crud'
import { PageHeader, Person } from '@/components/common/page'
import { useList } from '@/lib/api'
import { useNames } from '@/lib/lookups'
import { hasRole, useSession } from '@/lib/session'
import type { Department, Employee } from '@/lib/types'

export const Route = createFileRoute('/app/people/organization')({ component: Organization })

function Organization() {
  const names = useNames()
  const { session } = useSession()
  const departments = useList('departments').data
  const employees = useList('employees').data
  const canEdit = hasRole(session, 'HR', 'Workspace Admin', 'Director')
  const roots = departments.filter((d) => !d.parentId)

  return (
    <>
      <PageHeader title="Organization" description="Flexible organization structure: departments, sub-units, heads and members. Functions can be merged depending on company scale." />
      <Tabs defaultValue="chart">
        <TabsList>
          <TabsTrigger value="chart">Org chart</TabsTrigger>
          <TabsTrigger value="departments">Department management</TabsTrigger>
          <TabsTrigger value="reporting">Reporting lines</TabsTrigger>
        </TabsList>
        <TabsContent value="chart" className="mt-4">
          <div className="overflow-x-auto pb-4">
            <div className="flex min-w-max flex-col items-center gap-6">
              {roots.map((d) => (
                <DeptNode key={d.id} dept={d} all={departments} employees={employees} names={names} />
              ))}
            </div>
          </div>
        </TabsContent>
        <TabsContent value="departments" className="mt-4">
          <CrudTable
            collection="departments"
            entityName="Department"
            canCreate={canEdit}
            canEdit={canEdit}
            canDelete={canEdit}
            columns={[
              { id: 'name', header: 'Department', accessorFn: (r) => r.name, cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
              { id: 'code', header: 'Code', accessorKey: 'code' },
              { id: 'parent', header: 'Parent', accessorFn: (r) => names.department(r.parentId) },
              { id: 'head', header: 'Head', accessorFn: (r) => names.employee(r.headId) },
              { id: 'members', header: 'Members', accessorFn: (r) => employees.filter((e) => e.departmentId === r.id).length },
              { id: 'function', header: 'Function', accessorKey: 'function', cell: ({ getValue }) => <span className="line-clamp-1 max-w-80 text-xs text-muted-foreground">{getValue()}</span> },
            ]}
            fields={[
              { name: 'name', label: 'Name', required: true },
              { name: 'code', label: 'Code', required: true },
              { name: 'parentId', label: 'Parent department', type: 'select', options: names.options.departments },
              { name: 'headId', label: 'Department head', type: 'select', options: names.options.employees },
              { name: 'function', label: 'Function / responsibilities', type: 'textarea' },
            ]}
          />
        </TabsContent>
        <TabsContent value="reporting" className="mt-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border p-4 text-sm">
              <h3 className="font-semibold">Functional reporting</h3>
              <p className="mt-1 text-muted-foreground">Direct manager is responsible for development, coaching, capacity and evaluation.</p>
            </div>
            <div className="rounded-lg border p-4 text-sm">
              <h3 className="font-semibold">Project reporting</h3>
              <p className="mt-1 text-muted-foreground">Project Manager assigns work, supervises quality and gives contribution feedback to the functional manager.</p>
            </div>
          </div>
          <ul className="mt-4 divide-y rounded-lg border">
            {employees.map((e) => (
              <li key={e.id} className="grid grid-cols-1 gap-2 p-3 text-sm sm:grid-cols-3">
                <Link to="/app/people/employees/$employeeId" params={{ employeeId: e.id }} className="hover:underline">
                  <Person name={e.name} sub={names.position(e.positionId)} />
                </Link>
                <span className="text-muted-foreground">Functional → <span className="text-foreground">{names.employee(e.managerId)}</span></span>
                <span className="text-muted-foreground">Department → <span className="text-foreground">{names.department(e.departmentId)}</span></span>
              </li>
            ))}
          </ul>
        </TabsContent>
      </Tabs>
    </>
  )
}

function DeptNode({ dept, all, employees, names }: { dept: Department; all: Department[]; employees: Employee[]; names: ReturnType<typeof useNames> }) {
  const children = all.filter((d) => d.parentId === dept.id)
  const members = employees.filter((e) => e.departmentId === dept.id && e.id !== dept.headId)
  return (
    <div className="flex flex-col items-center">
      <div className="w-60 rounded-xl border bg-card p-3 shadow-xs">
        <div className="text-[11px] font-semibold tracking-wide text-primary uppercase">{dept.code}</div>
        <div className="text-sm font-semibold">{dept.name}</div>
        <div className="mt-2">
          <Person name={names.employee(dept.headId)} sub="Head" />
        </div>
        {members.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {members.map((m) => (
              <Link key={m.id} to="/app/people/employees/$employeeId" params={{ employeeId: m.id }} className="rounded bg-muted px-1.5 py-0.5 text-[11px] hover:bg-primary/10">
                {m.name.split(' ')[0]}
              </Link>
            ))}
          </div>
        )}
      </div>
      {children.length > 0 && (
        <>
          <div className="h-5 w-px bg-border" />
          <div className="relative flex gap-4 pt-5">
            <div className="absolute top-0 right-30 left-30 h-px bg-border" />
            {children.map((c) => (
              <div key={c.id} className="relative flex flex-col items-center">
                <div className="absolute -top-5 h-5 w-px bg-border" />
                <DeptNode dept={c} all={all} employees={employees} names={names} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
