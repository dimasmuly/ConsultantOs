import { useList } from '@/lib/api'
import { monthlyValue, planAt, saasKpis } from '@/lib/calc'
import { TODAY } from '@/lib/format'
import type { Subscription } from '@/lib/types'

export function useSaas() {
  const customers = useList('saasCustomers').data
  const tenants = useList('tenants').data
  const subs = useList('subscriptions').data
  const plans = useList('plans').data
  const events = useList('subscriptionEvents').data
  const invoices = useList('saasInvoices').data
  const payments = useList('saasPayments').data
  const tickets = useList('supportTickets').data
  const health = useList('customerHealth').data
  const marketing = useList('marketingSpend').data
  const modules = useList('saasModules').data
  const kpis = saasKpis(customers, subs, plans, events, marketing)
  const customerName = (id?: string) => customers.find((c) => c.id === id)?.companyName ?? '—'
  const planName = (id?: string) => plans.find((p) => p.id === id)?.name ?? '—'
  const mrrOf = (s: Subscription) => (['Active', 'Past Due'].includes(s.status) ? monthlyValue(s, plans.find((p) => p.id === planAt(s, TODAY, events))) : 0)
  return { customers, tenants, subs, plans, events, invoices, payments, tickets, health, marketing, modules, kpis, customerName, planName, mrrOf }
}

export const invoiceTotalSaas = (i: { amount: number; discount: number; tax: number }) => i.amount - i.discount + i.tax
