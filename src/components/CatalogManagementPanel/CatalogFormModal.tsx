import { useState, type FormEvent } from 'react'
import { Button, TextArea, TextField } from '../FormControls'
import { Modal } from '../Modal'
import {
  CATALOG_DESCRIPTION_MAX_LENGTH,
  CATALOG_NAME_MAX_LENGTH,
  type CatalogInput,
  type CatalogRecord,
} from '../../services/catalogService'
import { errorMessage } from './format'
import { useSaveCatalog } from './useCatalogs'

export interface CatalogFormModalProps {
  /** 'new' opens an empty form; a catalog opens it for editing; null closes it. */
  target: CatalogRecord | 'new' | null
  /** The workspace's catalogs, to catch duplicate names before the round trip. */
  existing: CatalogRecord[]
  /** The workspace a new catalog goes into. */
  workspaceId: string
  onClose: () => void
  onSaved: (catalog: CatalogRecord) => void
}

function validate(input: CatalogInput, existing: CatalogRecord[], ownId?: string) {
  const name = input.name.trim()
  return {
    name: !name
      ? 'Enter a name.'
      : existing.some((c) => c.id !== ownId && c.name.toLowerCase() === name.toLowerCase())
        ? 'A catalog with this name already exists.'
        : undefined,
  }
}

/** Create and edit share this form; the wrapper remounts it (by key) for each catalog. */
function CatalogForm({ target, workspaceId, existing, onClose, onSaved }: Omit<CatalogFormModalProps, 'target'> & { target: CatalogRecord | 'new' }) {
  const editing = target !== 'new'
  const [input, setInput] = useState<CatalogInput>(
    editing ? { name: target.name, description: target.description } : { name: '', description: '' },
  )
  const [attempted, setAttempted] = useState(false)
  const save = useSaveCatalog(workspaceId)
  const ownId = editing ? target.id : undefined
  const errors: Partial<ReturnType<typeof validate>> = attempted ? validate(input, existing, ownId) : {}
  const unchanged = editing && input.name.trim() === target.name && input.description.trim() === target.description

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setAttempted(true)
    if (Object.values(validate(input, existing, ownId)).some(Boolean) || save.isPending) return
    save.mutate({ id: ownId, input }, { onSuccess: onSaved })
  }

  const formId = 'ct-catalog-form'
  return (
    <Modal
      open
      title={editing ? `Edit ${target.name}` : 'New catalog'}
      onClose={onClose}
      dismissible={!save.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button type="submit" form={formId} loading={save.isPending} disabled={unchanged}>
            {save.isPending ? 'Saving…' : editing ? 'Save changes' : 'Create catalog'}
          </Button>
        </>
      }
    >
      <form id={formId} className="ct-form" onSubmit={submit} noValidate>
        {save.isError && <p className="ct-form__error" role="alert">{errorMessage(save.error)}</p>}
        <fieldset className="ct-form__fields" disabled={save.isPending}>
          <legend className="fc-visually-hidden">Catalog details</legend>
          <TextField label="Name" required autoFocus value={input.name} error={errors.name}
            placeholder="e.g. Marketing" autoComplete="off" maxLength={CATALOG_NAME_MAX_LENGTH}
            onChange={(e) => setInput((i) => ({ ...i, name: e.target.value }))} />
          <TextArea label="Description" value={input.description}
            hint="Optional. What this catalog holds and who uses it."
            maxLength={CATALOG_DESCRIPTION_MAX_LENGTH}
            onChange={(e) => setInput((i) => ({ ...i, description: e.target.value }))} />
        </fieldset>
      </form>
    </Modal>
  )
}

export function CatalogFormModal(props: CatalogFormModalProps) {
  if (!props.target) return null
  const { target } = props
  return <CatalogForm key={target === 'new' ? 'new' : target.id} {...props} target={target} />
}
