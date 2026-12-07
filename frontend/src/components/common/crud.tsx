import { useState, type ReactNode } from 'react'
import { MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useList, useMutations } from '@/lib/api'
import type { CollectionName, Row } from '@/lib/mock/db'
import { DataTable, type Columns, type FilterDef } from './data-table'
import { ConfirmDialog, FormDialog, type FieldConfig } from './form-dialog'

export interface RowAction<T> {
  label: string
  icon?: ReactNode
  onClick: (row: T) => void
  hidden?: (row: T) => boolean
}

/**
 * Generic list + create/edit/delete page body for a collection.
 * Columns and form fields are declared per module.
 */
export function CrudTable<K extends CollectionName>({
  collection,
  columns,
  fields,
  defaults,
  entityName,
  filters,
  searchPlaceholder,
  onRowClick,
  rowActions = [],
  canCreate = true,
  canEdit = true,
  canDelete = true,
  filter,
  beforeSave,
  toolbar,
  pageSize,
  data: dataOverride,
}: {
  collection: K
  columns: Columns<Row<K>>
  fields: FieldConfig[]
  defaults?: Partial<Row<K>>
  entityName: string
  filters?: FilterDef[]
  searchPlaceholder?: string
  onRowClick?: (row: Row<K>) => void
  rowActions?: RowAction<Row<K>>[]
  canCreate?: boolean
  canEdit?: boolean
  canDelete?: boolean
  filter?: (row: Row<K>) => boolean
  beforeSave?: (values: Record<string, unknown>, existing?: Row<K>) => Partial<Row<K>>
  toolbar?: ReactNode
  pageSize?: number
  data?: Row<K>[]
}) {
  const { data, isLoading } = useList(collection)
  const m = useMutations(collection)
  const [editing, setEditing] = useState<Row<K> | null>(null)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<Row<K> | null>(null)

  const rows = dataOverride ?? (filter ? data.filter(filter) : data)
  const hasActions = canEdit || canDelete || rowActions.length > 0

  const cols: Columns<Row<K>> = hasActions
    ? [
        ...columns,
        {
          id: '_actions',
          header: '',
          enableSorting: false,
          cell: ({ row }) => (
            <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Row actions">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {rowActions
                    .filter((a) => !a.hidden?.(row.original))
                    .map((a) => (
                      <DropdownMenuItem key={a.label} onClick={() => a.onClick(row.original)}>
                        {a.icon}
                        {a.label}
                      </DropdownMenuItem>
                    ))}
                  {canEdit && (
                    <DropdownMenuItem onClick={() => setEditing(row.original)}>
                      <Pencil />
                      Edit
                    </DropdownMenuItem>
                  )}
                  {canDelete && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onClick={() => setDeleting(row.original)}>
                        <Trash2 />
                        Delete
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ),
        },
      ]
    : columns

  return (
    <>
      <DataTable
        data={rows}
        columns={cols}
        loading={isLoading}
        filters={filters}
        searchPlaceholder={searchPlaceholder ?? `Search ${entityName.toLowerCase()}s…`}
        onRowClick={onRowClick ?? (canEdit ? (r) => setEditing(r) : undefined)}
        pageSize={pageSize}
        toolbar={
          <>
            {toolbar}
            {canCreate && (
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus />
                New {entityName.toLowerCase()}
              </Button>
            )}
          </>
        }
      />
      <FormDialog
        open={creating}
        onOpenChange={setCreating}
        title={`New ${entityName.toLowerCase()}`}
        fields={fields}
        initial={defaults as unknown as Record<string, unknown>}
        onSubmit={async (v) => {
          await m.create((beforeSave ? beforeSave(v) : { ...defaults, ...v }) as Partial<Row<K>>, `${entityName} created`)
        }}
      />
      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title={`Edit ${entityName.toLowerCase()}`}
        fields={fields}
        initial={(editing ?? undefined) as unknown as Record<string, unknown> | undefined}
        onSubmit={async (v) => {
          if (!editing) return
          const id = (editing as { id: string }).id
          await m.update(id, (beforeSave ? beforeSave(v, editing) : v) as Partial<Row<K>>, `${entityName} updated`)
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${entityName.toLowerCase()}?`}
        description="This action is recorded in the audit log and cannot be undone."
        confirmLabel="Delete"
        destructive
        onConfirm={() => deleting && m.remove((deleting as { id: string }).id, `${entityName} deleted`)}
      />
    </>
  )
}
