import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CrudTable } from '@/components/common/crud'
import { right } from '@/components/common/data-table'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useSaas } from '@/features/saas'
import { TODAY, formatDate, formatIDRCompact } from '@/lib/format'

export const Route = createFileRoute('/provider/customers/')({ component: Customers })

const STATUSES = ['Prospect', 'Registered', 'Trial', 'Active', 'Past Due', 'Suspended', 'Cancelled']

function Customers() {
  const s = useSaas()
  const navigate = useNavigate()
  const subOf = (id: string) => s.subs.filter((x) => x.customerId === id).sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
  return (
    <>
      <PageHeader title="Customer Management" description="Companies that use (or may use) ConsultingOS. A customer account buys the subscription; its workspace admin and business users use the product." />
      <StatGrid cols={4}>
        {['Active', 'Trial', 'Past Due', 'Suspended'].map((st) => (
          <StatCard key={st} label={st} value={s.customers.filter((c) => c.status === st).length} tone={st === 'Active' ? 'success' : st === 'Trial' ? 'default' : 'warning'} />
        ))}
      </StatGrid>
      <div className="mt-6">
        <CrudTable
          collection="saasCustomers"
          entityName="Customer"
          canDelete={false}
          onRowClick={(r) => navigate({ to: '/provider/customers/$customerId', params: { customerId: r.id } })}
          filters={[{ id: 'status', label: 'Status' }, { id: 'industry', label: 'Industry' }, { id: 'am', label: 'Account manager' }]}
          defaults={{ status: 'Prospect', verified: false, registeredAt: TODAY, accountManager: 'Rafi Hakim', companySize: '11–30' }}
          beforeSave={(v, ex) => ({ ...v, legalName: v.legalName || v.companyName, ...(ex ? {} : { verified: false, registeredAt: TODAY }) }) as never}
          columns={[
            { id: 'name', header: 'Company', accessorFn: (r) => r.companyName, cell: ({ row }) => <div><div className="font-medium">{row.original.companyName}</div><div className="text-xs text-muted-foreground">{row.original.primaryContact} · {row.original.email}</div></div> },
            { id: 'industry', header: 'Industry', accessorFn: (r) => r.industry },
            { id: 'size', header: 'Size', accessorFn: (r) => r.companySize },
            { id: 'plan', header: 'Plan', accessorFn: (r) => s.planName(subOf(r.id)?.planId) },
            { id: 'mrr', header: 'MRR', accessorFn: (r) => (subOf(r.id) ? s.mrrOf(subOf(r.id)!) : 0), ...right, cell: ({ getValue }) => (getValue() ? formatIDRCompact(getValue()) : '—') },
            { id: 'am', header: 'Account manager', accessorFn: (r) => r.accountManager },
            { id: 'source', header: 'Source', accessorFn: (r) => r.acquisitionSource },
            { id: 'registered', header: 'Registered', accessorFn: (r) => r.registeredAt, cell: ({ getValue }) => formatDate(getValue()) },
            { id: 'status', header: 'Status', accessorFn: (r) => r.status, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
          ]}
          fields={[
            { name: 'companyName', label: 'Company name', required: true },
            { name: 'legalName', label: 'Legal business name' },
            { name: 'industry', label: 'Industry', type: 'select', options: ['Management Consulting', 'Mining Consulting', 'Engineering Consulting', 'Environmental Consulting', 'Business & Financial Advisory', 'Technical Advisory', 'Research & Advisory', 'Project-Based Consulting'], required: true },
            { name: 'companySize', label: 'Company size', type: 'select', options: ['1–10', '11–30', '31–50', '51–100', '100+'] },
            { name: 'address', label: 'Business address', full: true },
            { name: 'primaryContact', label: 'Primary contact', required: true },
            { name: 'email', label: 'Business email', type: 'email', required: true },
            { name: 'phone', label: 'Contact number' },
            { name: 'acquisitionSource', label: 'Acquisition source', type: 'select', options: ['Direct B2B Sales', 'Professional Networking', 'Consulting Industry Communities', 'Business Partnerships', 'Referral Programs', 'Industry Events', 'Product Demonstrations', 'Content Marketing', 'Website and Inbound Leads', 'Internal Pilot'] },
            { name: 'accountManager', label: 'Account manager', type: 'select', options: ['Rafi Hakim', 'Intan Permata'] },
            { name: 'status', label: 'Status', type: 'select', options: STATUSES },
          ]}
        />
      </div>
    </>
  )
}
