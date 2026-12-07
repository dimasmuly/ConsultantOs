import { differenceInCalendarDays, format, parseISO } from 'date-fns'

export const TODAY = '2026-11-23'

const idr = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

export function formatIDR(value: number | undefined | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return idr.format(Math.round(value))
}

/** Compact IDR: Rp1,2 M / Rp850 jt */
export function formatIDRCompact(value: number | undefined | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1e12) return `${sign}Rp${trim(abs / 1e12)} T`
  if (abs >= 1e9) return `${sign}Rp${trim(abs / 1e9)} M`
  if (abs >= 1e6) return `${sign}Rp${trim(abs / 1e6)} jt`
  if (abs >= 1e3) return `${sign}Rp${trim(abs / 1e3)} rb`
  return `${sign}Rp${abs}`
}

function trim(n: number) {
  return n.toLocaleString('id-ID', { maximumFractionDigits: n >= 100 ? 0 : 1 })
}

export function formatNumber(value: number | undefined | null, digits = 0): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  return value.toLocaleString('id-ID', { maximumFractionDigits: digits })
}

export function formatPct(value: number | undefined | null, digits = 1): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—'
  return `${value.toLocaleString('id-ID', { maximumFractionDigits: digits })}%`
}

export function formatDate(value: string | undefined | null, pattern = 'd MMM yyyy'): string {
  if (!value) return '—'
  try {
    return format(parseISO(value), pattern)
  } catch {
    return value
  }
}

export function formatMonth(value: string): string {
  return formatDate(`${value.slice(0, 7)}-01`, 'MMM yyyy')
}

export function daysBetween(from: string, to: string): number {
  return differenceInCalendarDays(parseISO(to), parseISO(from))
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

export function nowISO(): string {
  return `${TODAY}T${new Date().toISOString().slice(11, 19)}`
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`
}

export function sum<T>(items: T[], fn: (item: T) => number): number {
  return items.reduce((acc, item) => acc + (fn(item) || 0), 0)
}

export function groupBy<T, K extends string>(items: T[], fn: (item: T) => K): Record<K, T[]> {
  const out = {} as Record<K, T[]>
  for (const item of items) {
    const key = fn(item)
    ;(out[key] ||= []).push(item)
  }
  return out
}
