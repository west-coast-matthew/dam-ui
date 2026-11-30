import type { CatalogRecord } from '../../services/catalogService'
import { Button } from '../FormControls'
import { Modal } from '../Modal'
import { errorMessage } from './format'
import { useDeleteCatalog } from './useCatalogs'

export interface DeleteCatalogModalProps {
  catalog: CatalogRecord
  onClose: () => void
  onDeleted: (catalog: CatalogRecord) => void
}

/** Confirms deleting a catalog. The service refuses while the catalog still has contents; the reason shows here. */
export function DeleteCatalogModal({ catalog, onClose, onDeleted }: DeleteCatalogModalProps) {
  const remove = useDeleteCatalog()
  return (
    <Modal
      open
      size="sm"
      title={`Delete ${catalog.name}?`}
      onClose={onClose}
      dismissible={!remove.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={remove.isPending} autoFocus>Keep catalog</Button>
          <Button variant="danger" loading={remove.isPending}
            onClick={() => remove.mutate(catalog, { onSuccess: () => onDeleted(catalog) })}>
            {remove.isPending ? 'Deleting…' : 'Delete catalog'}
          </Button>
        </>
      }
    >
      {remove.isError && <p className="ct-form__error" role="alert">{errorMessage(remove.error)}</p>}
      <p className="ct-confirm">
        This deletes the catalog <strong>{catalog.name}</strong> with its categories and tags. It can't be undone.
      </p>
      <p className="ct-confirm">A catalog that still has assets or lightboxes can't be deleted.</p>
    </Modal>
  )
}
