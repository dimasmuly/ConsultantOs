import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DetailList, PageHeader, Section } from '@/components/common/page'
import { invoiceOutstanding, laborCostOf, projectFinancials } from '@/lib/calc'
import { TODAY, formatIDR, formatMonth, formatPct, sum } from '@/lib/format'
import { useFinanceCtx, useNames } from '@/lib/lookups'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/app/finance/reports')({ component: FinancialReports })

type ReportKey = 'pnl' | 'monthly' | 'cash' | 'ar'
const REPORTS: { key: ReportKey; title: string; definition: string; source: string; owner: string }[] = [
  { key: 'pnl', title: 'Project P&L summary', definition: 'Recognized revenue − direct costs (labor + approved expenses) − allocated overhead', source: 'Revenue recognition, approved timesheets, expenses, overhead pools', owner: 'Finance Manager' },
  { key: 'monthly', title: 'Monthly revenue & cost', definition: 'Recognized revenue and direct costs by calendar month', source: 'Revenue recognition, timesheets, expenses', owner: 'Finance Manager' },
  { key: 'cash', title: 'Cash flow statement', definition: 'Cash received from clients vs. project expenses paid (cash basis, incl. VAT)', source: 'Payments, paid expenses', owner: 'Finance Manager' },
  { key: 'ar', title: 'Receivables by client', definition: 'Outstanding invoice balances by client', source: 'Invoices, payments', owner: 'Finance Manager' },
]

function toCsv(rows: (string | number)[][]) {
  return rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(',')).join('\n')
}

function FinancialReports() {
  const ctx = useFinanceCtx()
  const names = useNames()
  const [key, setKey] = useState<ReportKey>('pnl')
  const report = REPORTS.find((r) => r.key === key)!
  const emp = new Map(ctx.employees.map((e) => [e.id, e]))
  const months = Array.from({ length: 11 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`)

  let header: string[] = []
  let rows: (string | number)[][] = []
  let totals: (string | number)[] | null = null

  if (key === 'pnl') {
    const fins = ctx.projects.filter((p) => p.contractId).map((p) => projectFinancials(p, ctx))
    header = ['Project', 'Revenue', 'Labor', 'Expenses', 'Gross profit', 'Margin', 'Overhead', 'Contribution']
    rows = fins.map((f) => [f.project.code, f.recognized, f.labor, f.expenses, f.grossProfit, f.grossMargin, f.overhead, f.contribution])
    const rev = sum(fins, (f) => f.recognized)
    const gp = sum(fins, (f) => f.grossProfit)
    totals = ['Total', rev, sum(fins, (f) => f.labor), sum(fins, (f) => f.expenses), gp, rev ? (gp / rev) * 100 : 0, sum(fins, (f) => f.overhead), sum(fins, (f) => f.contribution)]
  } else if (key === 'monthly') {
    header = ['Month', 'Revenue', 'Labor', 'Expenses', 'Gross profit', 'Margin']
    rows = months.map((m) => {
      const rev = sum(ctx.revenue.filter((r) => r.period === m), (r) => r.amount)
      const lab = laborCostOf(ctx.timesheets.filter((t) => t.date.startsWith(m) && t.projectId !== 'internal'), emp)
      const exp = sum(ctx.expenses.filter((e) => e.date.startsWith(m) && ['Approved', 'Paid'].includes(e.status)), (e) => e.amount)
      return [formatMonth(m), rev, lab, exp, rev - lab - exp, rev ? ((rev - lab - exp) / rev) * 100 : 0]
    })
  } else if (key === 'cash') {
    header = ['Month', 'Cash in (client payments)', 'Cash out (expenses paid)', 'Net cash flow', 'Cumulative']
    let cum = 0
    rows = months.map((m) => {
      const inn = sum(ctx.payments.filter((p) => p.date.startsWith(m)), (p) => p.amount)
      const out = sum(ctx.expenses.filter((e) => e.date.startsWith(m) && e.status === 'Paid'), (e) => e.amount)
      cum += inn - out
      return [formatMonth(m), inn, out, inn - out, cum]
    })
  } else {
    header = ['Client', 'Invoices open', 'Outstanding']
    const byClient = new Map<string, { n: number; amt: number }>()
    for (const i of ctx.invoices) {
      const o = invoiceOutstanding(i, ctx.payments)
      if (o <= 0) continue
      const cur = byClient.get(i.clientId) ?? { n: 0, amt: 0 }
      byClient.set(i.clientId, { n: cur.n + 1, amt: cur.amt + o })
    }
    rows = [...byClient.entries()].map(([cid, v]) => [names.client(cid), v.n, v.amt])
  }

  const isPct = (h: string) => h === 'Margin'
  const fmt = (h: string, v: string | number) => (typeof v === 'number' ? (isPct(h) ? formatPct(v) : h === 'Invoices open' ? v : formatIDR(v)) : v)

  const download = () => {
    const blob = new Blob([toCsv([header, ...rows, ...(totals ? [totals] : [])])], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${report.key}-${TODAY}.csv`
    a.click()
  }

  return (
    <>
      <PageHeader title="Financial Reporting" description="Standard financial reports. Each report states its period, data source, indicator definition, owner, refresh time and access rights." />
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <nav className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
          {REPORTS.map((r) => (
            <button key={r.key} type="button" onClick={() => setKey(r.key)} className={cn('rounded-md px-3 py-2 text-left text-sm whitespace-nowrap hover:bg-muted', key === r.key && 'bg-primary/10 font-medium text-primary')}>
              {r.title}
            </button>
          ))}
        </nav>
        <Section title={report.title} actions={<Button size="sm" variant="outline" onClick={download}><Download /> Export CSV</Button>}>
          <div className="mb-4 rounded-lg bg-muted/40 p-3">
            <DetailList cols={3} items={[['Period', `1 Jan 2026 – ${TODAY}`], ['Data source', report.source], ['Definition', report.definition], ['Owner', report.owner], ['Updated', `Real-time · ${TODAY}`], ['Access', 'Director, Finance']]} />
          </div>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  {header.map((h, i) => <TableHead key={h} className={cn(i > 0 && 'text-right')}>{h}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r, i) => (
                  <TableRow key={i}>
                    {r.map((c, j) => <TableCell key={j} className={cn(j > 0 && 'text-right tabular-nums', typeof c === 'number' && c < 0 && 'text-destructive')}>{fmt(header[j], c)}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
              {totals && (
                <TableFooter>
                  <TableRow>{totals.map((c, j) => <TableCell key={j} className={cn(j > 0 && 'text-right tabular-nums')}>{fmt(header[j], c)}</TableCell>)}</TableRow>
                </TableFooter>
              )}
            </Table>
          </div>
        </Section>
      </div>
    </>
  )
}
