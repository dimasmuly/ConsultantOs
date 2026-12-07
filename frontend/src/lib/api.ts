/**
 * Data hooks. Today they read the mock DB; later swap the queryFn bodies for
 * the orval-generated client of the Go API — page components stay the same.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { db, type CollectionName, type Row } from './mock/db'
import { useSession } from './session'

const latency = () => new Promise((r) => setTimeout(r, 40))

export function useList<K extends CollectionName>(k: K) {
  const { session } = useSession()
  const tenant = session?.mode === 'workspace' ? session.tenantId : 'provider'
  const q = useQuery({
    queryKey: [k, tenant],
    queryFn: async () => {
      await latency()
      return db.list(k)
    },
  })
  return { data: (q.data ?? []) as Row<K>[], isLoading: q.isLoading }
}

export function useRecord<K extends CollectionName>(k: K, id: string | undefined) {
  const { data, isLoading } = useList(k)
  return { data: data.find((r) => (r as { id: string }).id === id), isLoading }
}

export function useInvalidate() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries()
}

export function useMutations<K extends CollectionName>(k: K) {
  const invalidate = useInvalidate()
  const create = useMutation({
    mutationFn: async (row: Partial<Row<K>>) => db.insert(k, row),
    onSuccess: () => invalidate(),
  })
  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Row<K>> }) => db.update(k, id, patch),
    onSuccess: () => invalidate(),
  })
  const remove = useMutation({
    mutationFn: async (id: string) => db.remove(k, id),
    onSuccess: () => invalidate(),
  })
  return {
    create: async (row: Partial<Row<K>>, msg = 'Saved') => {
      const r = await create.mutateAsync(row)
      toast.success(msg)
      return r
    },
    update: async (id: string, patch: Partial<Row<K>>, msg: string | false = 'Updated') => {
      const r = await update.mutateAsync({ id, patch })
      if (msg) toast.success(msg)
      return r
    },
    remove: async (id: string, msg = 'Deleted') => {
      await remove.mutateAsync(id)
      toast.success(msg)
    },
  }
}

/** Lookup helper: id → record map for a collection. */
export function useLookup<K extends CollectionName>(k: K) {
  const { data } = useList(k)
  const map = new Map<string, Row<K>>()
  for (const r of data) map.set((r as { id: string }).id, r)
  return map
}
