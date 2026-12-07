import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CrudTable } from '@/components/common/crud'
import { Meter, PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useSaas } from '@/features/saas'
import { TODAY, daysBetween, formatDate, formatIDRCompact } from '@/lib/format'

export const Route = createFileRoute('/provider/success')({ component: Success })

function Success() {
  const s = useSaas()
  const navigate = useNavigate()
  const renewalOf = (cid: string) => s.subs.find((x) => x.customerId === cid && x.status !== 'Cancelled')
  return (
    <>
      <PageHeader title="Customer Success" description="Keep customers getting value: health monitoring, product adoption, engagement, satisfaction, renewal follow-up, churn risk and account reviews." />
      <StatGrid cols={4}>
        <StatCard label="Avg health score" value={Math.round(s.health.reduce((a, h) => a + h.score, 0) / Math.max(1, s.health.length))} />
        <StatCard label="High churn risk" value={s.health.filter((h) => h.churnRisk === 'High').length} tone="danger" hint={formatIDRCompact(s.health.filter((h) => h.churnRisk === 'High').reduce((a, h) => a + (renewalOf(h.customerId) ? s.mrrOf(renewalOf(h.customerId)!) : 0), 0)) + ' MRR at risk'} />
        <StatCard label="Avg CSAT" value={(s.health.reduce((a, h) => a + h.csat, 0) / Math.max(1, s.health.length)).toFixed(1)} hint="out of 5" />
        <StatCard label="Reviews overdue (> 60 days)" value={s.health.filter((h) => daysBetween(h.lastAccountReview, TODAY) > 60).length} tone="warning" />
      </StatGrid>
      <div className="mt-6">
        <CrudTable
          collection="customerHealth"
          entityName="Health record"
          canCreate={false}
          canDelete={false}
          filters={[{ id: 'risk', label: 'Churn risk' }]}
          rowActions={[{ label: 'Open customer', onClick: (r) => navigate({ to: '/provider/customers/$customerId', params: { customerId: r.customerId } }) }]}
          beforeSave={(v) => ({ ...v, score: Number(v.score), adoption: Number(v.adoption), engagement: Number(v.engagement), csat: Number(v.csat) }) as never}
          columns={[
            { id: 'customer', header: 'Customer', accessorFn: (r) => s.customerName(r.customerId), cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> },
            { id: 'score', header: 'Health', accessorFn: (r) => r.score, cell: ({ getValue }) => <div className="w-28"><Meter value={getValue()} /></div> },
            { id: 'adoption', header: 'Adoption', accessorFn: (r) => r.adoption, meta: { align: 'right' }, cell: ({ getValue }) => `${getValue()}%` },
            { id: 'engagement', header: 'Engagement', accessorFn: (r) => r.engagement, meta: { align: 'right' }, cell: ({ getValue }) => `${getValue()}%` },
            { id: 'csat', header: 'CSAT', accessorFn: (r) => r.csat, meta: { align: 'right' } },
            { id: 'renewal', header: 'Renewal', accessorFn: (r) => renewalOf(r.customerId)?.renewalDate ?? '', cell: ({ getValue }) => (getValue() ? formatDate(getValue()) : '—') },
            { id: 'review', header: 'Last account review', accessorFn: (r) => r.lastAccountReview, cell: ({ getValue }) => formatDate(getValue()) },
            { id: 'risk', header: 'Churn risk', accessorFn: (r) => r.churnRisk, cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
            { id: 'next', header: 'Next action', accessorFn: (r) => r.nextAction, cell: ({ getValue }) => <span className="line-clamp-1 max-w-56 text-xs">{getValue()}</span> },
          ]}
          fields={[
            { name: 'score', label: 'Health score (0–100)', type: 'number', min: 0, max: 100 },
            { name: 'churnRisk', label: 'Churn risk', type: 'select', options: ['Low', 'Medium', 'High'] },
            { name: 'adoption', label: 'Product adoption (%)', type: 'percent' },
            { name: 'engagement', label: 'Engagement (%)', type: 'percent' },
            { name: 'csat', label: 'CSAT (1–5)', type: 'number', min: 1, max: 5 },
            { name: 'lastAccountReview', label: 'Last account review', type: 'date' },
            { name: 'nextAction', label: 'Next action / renewal follow-up', type: 'textarea' },
          ]}
        />
      </div>
    </>
  )
}
