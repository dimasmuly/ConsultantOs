import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { FormDialog } from '@/components/common/form-dialog'
import { PageHeader, Section, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useSaas } from '@/features/saas'
import { useMutations } from '@/lib/api'
import { formatIDR, formatIDRCompact } from '@/lib/format'
import type { Plan } from '@/lib/types'

export const Route = createFileRoute('/provider/plans')({ component: Plans })

function Plans() {
  const s = useSaas()
  const m = useMutations('plans')
  const [editing, setEditing] = useState<Plan | null>(null)
  const [scenario, setScenario] = useState<Record<string, number>>({ 'pl-starter': 10, 'pl-pro': 7, 'pl-ent': 3 })
  const std = s.plans.filter((p) => !p.isCustom)
  const mrr = std.reduce((a, p) => a + (scenario[p.id] ?? 0) * p.monthlyPrice, 0)
  const toggle = (p: Plan, moduleId: string, on: boolean) => m.update(p.id, { moduleIds: on ? [...p.moduleIds, moduleId] : p.moduleIds.filter((x) => x !== moduleId) }, false)
  return (
    <>
      <PageHeader title="Product & Pricing Management" description="Starter, Professional, Enterprise and Custom packages. Prices, user limits and feature availability are hypotheses to be validated with the market." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {s.plans.map((p) => (
          <Section key={p.id} title={p.name} description={p.target} actions={<Button size="icon-sm" variant="ghost" aria-label="Edit plan" onClick={() => setEditing(p)}><Pencil /></Button>}>
            <div className="text-2xl font-semibold">{p.isCustom ? 'Negotiated' : formatIDR(p.monthlyPrice)}<span className="text-xs font-normal text-muted-foreground">{p.isCustom ? '' : ' / month'}</span></div>
            <div className="mt-1 text-xs text-muted-foreground">{p.isCustom ? 'Based on needs' : `${formatIDR(p.annualPrice)} / year · up to ${p.userLimit} users`}</div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span>{s.subs.filter((x) => x.planId === p.id && ['Active', 'Past Due', 'Trial'].includes(x.status)).length} subscribers</span>
              <StatusBadge status={p.active ? 'Active' : 'Inactive'} />
            </div>
          </Section>
        ))}
      </div>
      <Section title="Modules per plan" description="Feature entitlement matrix — changes apply to new activations; existing tenants keep overrides" className="mt-4">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="py-2 text-left font-medium">Module</th>
                {s.plans.map((p) => <th key={p.id} className="px-2 py-2 font-medium">{p.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {s.modules.map((mod) => (
                <tr key={mod.id} className="border-b last:border-0">
                  <td className="py-2">{mod.name} <span className="text-xs text-muted-foreground">· {mod.domain}</span></td>
                  {s.plans.map((p) => (
                    <td key={p.id} className="text-center"><Checkbox checked={p.moduleIds.includes(mod.id)} onCheckedChange={(v) => toggle(p, mod.id, !!v)} aria-label={`${mod.name} in ${p.name}`} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="MRR scenario simulator" description="Illustrative simulation — not a projection or sales target (PRD §13.4)" className="mt-4">
        <div className="grid gap-4 md:grid-cols-[1fr_auto]">
          <div className="grid gap-3 sm:grid-cols-3">
            {std.map((p) => (
              <label key={p.id} className="flex flex-col gap-1 text-sm">
                <span className="text-xs text-muted-foreground">{p.name} customers</span>
                <Input type="number" min={0} value={scenario[p.id] ?? 0} onChange={(e) => setScenario({ ...scenario, [p.id]: Number(e.target.value) })} />
                <span className="text-xs tabular-nums text-muted-foreground">= {formatIDR((scenario[p.id] ?? 0) * p.monthlyPrice)}</span>
              </label>
            ))}
          </div>
          <StatGrid cols={2}>
            <StatCard label="Simulated MRR" value={formatIDRCompact(mrr)} hint={formatIDR(mrr)} />
            <StatCard label="Annualized" value={formatIDRCompact(mrr * 12)} hint={formatIDR(mrr * 12)} />
          </StatGrid>
        </div>
      </Section>
      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title={`Edit ${editing?.name ?? ''} plan`}
        initial={editing as unknown as Record<string, unknown>}
        fields={[
          { name: 'name', label: 'Plan name', required: true },
          { name: 'target', label: 'Target segment', full: true },
          { name: 'monthlyPrice', label: 'Monthly price', type: 'money' },
          { name: 'annualPrice', label: 'Annual price', type: 'money' },
          { name: 'userLimit', label: 'User limit', type: 'number' },
          { name: 'active', label: 'Available for sale', type: 'switch' },
        ]}
        onSubmit={(v) => editing && m.update(editing.id, { ...v, monthlyPrice: Number(v.monthlyPrice), annualPrice: Number(v.annualPrice), userLimit: Number(v.userLimit) } as never, 'Plan updated')}
      />
    </>
  )
}
