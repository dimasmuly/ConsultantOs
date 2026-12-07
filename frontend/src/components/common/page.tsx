import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Inbox } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'
import { initials } from '@/lib/format'

export function PageHeader({
  title,
  description,
  actions,
  back,
  meta,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  back?: { to: string; label: string }
  meta?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {back && (
          <Link to={back.to as never} className="mb-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            {back.label}
            <ChevronRight className="size-3" />
          </Link>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p>}
        {meta && <div className="mt-2 flex flex-wrap items-center gap-2">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
  progress,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  tone?: 'default' | 'success' | 'warning' | 'danger'
  progress?: number
}) {
  return (
    <Card size="sm" className="gap-2">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardDescription className="text-xs font-medium">{label}</CardDescription>
        {icon && <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>}
      </CardHeader>
      <CardContent>
        <div
          className={cn(
            'text-2xl font-semibold tracking-tight tabular-nums',
            tone === 'success' && 'text-success',
            tone === 'warning' && 'text-warning',
            tone === 'danger' && 'text-destructive',
          )}
        >
          {value}
        </div>
        {progress !== undefined && <Progress value={Math.min(100, progress)} className="mt-2 h-1.5" />}
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
}

export function StatGrid({ children, cols = 4 }: { children: ReactNode; cols?: 2 | 3 | 4 | 5 | 6 }) {
  const map = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4', 5: 'sm:grid-cols-3 lg:grid-cols-5', 6: 'sm:grid-cols-3 lg:grid-cols-6' }
  return <div className={cn('grid gap-3', cols >= 4 ? 'grid-cols-2' : 'grid-cols-1', map[cols])}>{children}</div>
}

export function Section({ title, description, actions, children, className }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      {(title || actions) && (
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            {title && <CardTitle className="text-sm font-semibold">{title}</CardTitle>}
            {description && <CardDescription className="mt-1 text-xs">{description}</CardDescription>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </CardHeader>
      )}
      <CardContent className="min-w-0">{children}</CardContent>
    </Card>
  )
}

export function DetailList({ items, cols = 2 }: { items: [string, ReactNode][]; cols?: 1 | 2 | 3 | 4 }) {
  const map = { 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4' }
  return (
    <dl className={cn('grid grid-cols-1 gap-x-6 gap-y-3', map[cols])}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="mt-0.5 text-sm font-medium break-words">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center">
      <Inbox className="size-8 text-muted-foreground/60" />
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="max-w-sm text-xs text-muted-foreground">{description}</p>}
      {action}
    </div>
  )
}

export function Person({ name, sub, size = 'sm' }: { name?: string; sub?: ReactNode; size?: 'sm' | 'md' }) {
  if (!name) return <span className="text-muted-foreground">—</span>
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary',
          size === 'sm' ? 'size-6 text-[10px]' : 'size-9 text-xs',
        )}
      >
        {initials(name)}
      </span>
      <span className="min-w-0">
        <span className="block truncate">{name}</span>
        {sub && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
      </span>
    </span>
  )
}

export function Meter({ value, max = 100, tone }: { value: number; max?: number; tone?: 'auto' | 'primary' }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  const color =
    tone === 'primary' ? 'bg-primary' : value > max ? 'bg-destructive' : pct >= 80 ? 'bg-success' : pct >= 50 ? 'bg-primary' : 'bg-warning'
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-full min-w-12 overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full', color)} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{Math.round((value / max) * 100)}%</span>
    </div>
  )
}

export function WorkflowSteps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-y-2">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
              i < current && 'bg-success/12 text-success',
              i === current && 'bg-primary text-primary-foreground',
              i > current && 'bg-muted text-muted-foreground',
            )}
          >
            <span className="tabular-nums">{i + 1}</span>
            {s}
          </span>
          {i < steps.length - 1 && <ChevronRight className="mx-0.5 size-3.5 text-muted-foreground" />}
        </li>
      ))}
    </ol>
  )
}
