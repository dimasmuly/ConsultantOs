import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormDialog } from '@/components/common/form-dialog'
import { DetailList, EmptyState, PageHeader, Section } from '@/components/common/page'
import { useList, useMutations } from '@/lib/api'
import { db } from '@/lib/mock/db'
import { useSettings } from '@/lib/lookups'
import { useWorkspace } from '@/lib/session'

export const Route = createFileRoute('/app/settings/company')({ component: Company })

function Company() {
  const s = useSettings()
  const session = useWorkspace()
  const m = useMutations('workspaceSettings')
  const departments = useList('departments').data
  const employees = useList('employees').data
  const [open, setOpen] = useState(false)
  const tenant = db.listAll('tenants').find((t) => t.id === session.tenantId)
  if (!s) return <EmptyState title="Workspace not configured yet" description="This tenant has no data — tenant isolation keeps every company's workspace separate." />
  return (
    <>
      <PageHeader title="Company Profile" description="Company information for this workspace. Each tenant has its own profile, organization and configuration." actions={<Button onClick={() => setOpen(true)}><Pencil /> Edit</Button>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="Company" className="lg:col-span-2">
          <DetailList items={[['Company name', s.companyName], ['Legal name', s.legalName], ['Industry', s.industry], ['NPWP', s.npwp], ['Address', s.address], ['Currency', s.currency], ['Timezone', s.timezone], ['Fiscal year starts', s.fiscalYearStart]]} />
        </Section>
        <Section title="Workspace">
          <DetailList cols={1} items={[['Tenant', tenant?.slug ?? session.tenantId], ['Workspace administrator', tenant?.adminName], ['Activated', tenant?.activatedAt], ['Data region', tenant?.dataRegion], ['Departments', departments.length], ['Employees', employees.length]]} />
        </Section>
      </div>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Edit company profile"
        initial={s as unknown as Record<string, unknown>}
        fields={[
          { name: 'companyName', label: 'Company name', required: true },
          { name: 'legalName', label: 'Legal name', required: true },
          { name: 'industry', label: 'Industry' },
          { name: 'npwp', label: 'NPWP (tax ID)' },
          { name: 'address', label: 'Address', type: 'textarea' },
          { name: 'currency', label: 'Base currency', type: 'select', options: ['IDR', 'USD'] },
          { name: 'timezone', label: 'Timezone' },
          { name: 'fiscalYearStart', label: 'Fiscal year start', type: 'select', options: ['January', 'April', 'July', 'October'] },
        ]}
        onSubmit={(v) => m.update(s.id, v as never, 'Company profile updated')}
      />
    </>
  )
}
