import { useEffect, useMemo, type ReactNode } from 'react'
import { Controller, useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

export type FieldType = 'text' | 'email' | 'number' | 'money' | 'percent' | 'date' | 'select' | 'textarea' | 'switch' | 'multiselect' | 'lines'

export type Option = { value: string; label: string }

export interface FieldConfig {
  name: string
  label: string
  type?: FieldType
  options?: (Option | string)[]
  required?: boolean
  placeholder?: string
  full?: boolean
  min?: number
  max?: number
  help?: string
}

const toOptions = (opts: FieldConfig['options']): Option[] => (opts ?? []).map((o) => (typeof o === 'string' ? { value: o, label: o } : o))

function buildSchema(fields: FieldConfig[]) {
  const shape: Record<string, z.ZodTypeAny> = {}
  for (const f of fields) {
    const t = f.type ?? 'text'
    let s: z.ZodTypeAny
    if (t === 'number' || t === 'money' || t === 'percent') {
      let n = z.coerce.number({ message: 'Must be a number' })
      if (f.min !== undefined) n = n.min(f.min, `Min ${f.min}`)
      if (f.max !== undefined) n = n.max(f.max, `Max ${f.max}`)
      s = n
    } else if (t === 'switch') s = z.boolean()
    else if (t === 'multiselect') s = f.required ? z.array(z.string()).min(1, 'Select at least one') : z.array(z.string())
    else if (t === 'lines') s = z.string()
    else if (t === 'email') s = f.required ? z.string().email('Invalid email') : z.union([z.literal(''), z.string().email('Invalid email')])
    else s = f.required ? z.string().min(1, 'Required') : z.string().optional().or(z.literal(''))
    shape[f.name] = s
  }
  return z.object(shape)
}

function toFormValues(fields: FieldConfig[], values: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const f of fields) {
    const v = values[f.name]
    const t = f.type ?? 'text'
    if (t === 'switch') out[f.name] = !!v
    else if (t === 'multiselect') out[f.name] = Array.isArray(v) ? v : []
    else if (t === 'lines') out[f.name] = Array.isArray(v) ? v.join('\n') : (v ?? '')
    else out[f.name] = v ?? ''
  }
  return out
}

function fromFormValues(fields: FieldConfig[], values: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...values }
  for (const f of fields) {
    if ((f.type ?? 'text') === 'lines')
      out[f.name] = String(values[f.name] ?? '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
  }
  return out
}

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  fields,
  initial,
  onSubmit,
  submitLabel = 'Save',
  extra,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  fields: FieldConfig[]
  initial?: Record<string, unknown>
  onSubmit: (values: Record<string, unknown>) => unknown
  submitLabel?: string
  extra?: ReactNode
}) {
  const schema = useMemo(() => buildSchema(fields), [fields])
  const form = useForm<Record<string, unknown>>({
    resolver: zodResolver(schema as never) as unknown as Resolver<Record<string, unknown>>,
    defaultValues: toFormValues(fields, initial ?? {}),
  })

  useEffect(() => {
    if (open) form.reset(toFormValues(fields, initial ?? {}))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const submit = form.handleSubmit(async (values) => {
    await onSubmit(fromFormValues(fields, values))
    onOpenChange(false)
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          {fields.map((f) => {
            const t = f.type ?? 'text'
            const err = form.formState.errors[f.name]?.message as string | undefined
            const full = f.full || t === 'textarea' || t === 'multiselect' || t === 'lines'
            return (
              <div key={f.name} className={cn('flex flex-col gap-1.5', full && 'sm:col-span-2')}>
                {t !== 'switch' && (
                  <Label htmlFor={f.name} className="text-xs">
                    {f.label}
                    {f.required && <span className="text-destructive">*</span>}
                  </Label>
                )}
                {t === 'select' ? (
                  <Controller
                    control={form.control}
                    name={f.name}
                    render={({ field }) => (
                      <Select value={(field.value as string) || undefined} onValueChange={field.onChange}>
                        <SelectTrigger id={f.name} className="w-full">
                          <SelectValue placeholder={f.placeholder ?? `Select ${f.label.toLowerCase()}`} />
                        </SelectTrigger>
                        <SelectContent>
                          {toOptions(f.options).map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                ) : t === 'textarea' || t === 'lines' ? (
                  <Textarea id={f.name} rows={t === 'lines' ? 4 : 3} placeholder={f.placeholder ?? (t === 'lines' ? 'One item per line' : undefined)} {...form.register(f.name)} />
                ) : t === 'switch' ? (
                  <Controller
                    control={form.control}
                    name={f.name}
                    render={({ field }) => (
                      <label className="flex items-center gap-2 pt-5 text-sm">
                        <Switch checked={!!field.value} onCheckedChange={field.onChange} />
                        {f.label}
                      </label>
                    )}
                  />
                ) : t === 'multiselect' ? (
                  <Controller
                    control={form.control}
                    name={f.name}
                    render={({ field }) => {
                      const val = (field.value as string[]) ?? []
                      return (
                        <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto rounded-md border p-2 sm:grid-cols-2">
                          {toOptions(f.options).map((o) => (
                            <label key={o.value} className="flex items-center gap-2 text-sm">
                              <Checkbox
                                checked={val.includes(o.value)}
                                onCheckedChange={(c) => field.onChange(c ? [...val, o.value] : val.filter((x) => x !== o.value))}
                              />
                              {o.label}
                            </label>
                          ))}
                        </div>
                      )
                    }}
                  />
                ) : (
                  <div className="relative">
                    {t === 'money' && <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">Rp</span>}
                    <Input
                      id={f.name}
                      type={t === 'date' ? 'date' : t === 'email' ? 'email' : t === 'text' ? 'text' : 'number'}
                      step={t === 'money' ? 1000 : 'any'}
                      placeholder={f.placeholder}
                      className={cn(t === 'money' && 'pl-8', t === 'percent' && 'pr-7')}
                      {...form.register(f.name)}
                    />
                    {t === 'percent' && <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">%</span>}
                  </div>
                )}
                {f.help && !err && <p className="text-xs text-muted-foreground">{f.help}</p>}
                {err && <p className="text-xs text-destructive">{err}</p>}
              </div>
            )
          })}
          {extra && <div className="sm:col-span-2">{extra}</div>}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  description?: string
  confirmLabel?: string
  destructive?: boolean
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={() => {
              onConfirm()
              onOpenChange(false)
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
