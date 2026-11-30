import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createCatalog, deleteCatalog, updateCatalog, type CatalogInput, type CatalogRecord } from '../../services/catalogService'

/** Every workspace's catalog list starts with this key (see useCatalogList). */
const CATALOGS = ['catalogs'] as const

/** Creates a catalog in the workspace (no id) or updates one, then refreshes the catalog lists. */
export function useSaveCatalog(workspaceId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: CatalogInput }) =>
      id ? updateCatalog(id, input) : createCatalog(workspaceId, input),
    onSuccess: () => client.invalidateQueries({ queryKey: CATALOGS }),
  })
}

/** Deletes a catalog, then refreshes the catalog lists. */
export function useDeleteCatalog() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (catalog: CatalogRecord) => deleteCatalog(catalog.id),
    onSuccess: (_, catalog) => {
      client.removeQueries({ queryKey: ['categories', catalog.id] })
      return client.invalidateQueries({ queryKey: CATALOGS })
    },
  })
}
