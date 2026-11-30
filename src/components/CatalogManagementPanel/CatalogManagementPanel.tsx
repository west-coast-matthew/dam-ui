import { useState } from 'react'
import { Link } from 'react-router'
import type { CatalogRecord } from '../../services/catalogService'
import { useWorkspace } from '../../workspace/useWorkspace'
import { useCatalogList } from '../CategoryManagementPanel/useCategories'
import { ErrorState } from '../ErrorState'
import { Button } from '../FormControls'
import { LoadingState } from '../LoadingState'
import { CatalogFormModal } from './CatalogFormModal'
import { DeleteCatalogModal } from './DeleteCatalogModal'
import { errorMessage, formatDate } from './format'
import { DeleteIcon, EditIcon, PlusIcon } from './icons'
import './CatalogManagementPanel.css'

export interface CatalogManagementPanelProps {
  className?: string
}

/** Lists the current workspace's catalogs, and creates, edits and deletes them in modals. */
export function CatalogManagementPanel(props: CatalogManagementPanelProps) {
  const { current } = useWorkspace()
  // Switching workspace starts over with that workspace's catalogs.
  return <CatalogManager key={current.id} {...props} />
}

function CatalogManager({ className }: CatalogManagementPanelProps) {
  const workspace = useWorkspace()
  const { id: workspaceId, name: workspaceName } = workspace.current
  const catalogs = useCatalogList(workspaceId)
  const [editing, setEditing] = useState<CatalogRecord | 'new' | null>(null)
  const [deleting, setDeleting] = useState<CatalogRecord | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  let body
  if (!workspaceId && workspace.status === 'error') {
    body = <ErrorState title="Couldn't load workspaces" message={errorMessage(workspace.error)} onRetry={workspace.reload} />
  } else if (!workspaceId && workspace.status === 'ready') {
    body = <p className="ct-empty">Create a workspace first; catalogs belong to a workspace.</p>
  } else if (catalogs.isPending) {
    body = <LoadingState label="Loading catalogs…" />
  } else if (catalogs.isError && !catalogs.data) {
    body = (
      <ErrorState title="Couldn't load catalogs" message={errorMessage(catalogs.error)}
        onRetry={() => void catalogs.refetch()} />
    )
  } else if (catalogs.data.length === 0) {
    body = <p className="ct-empty">{workspaceName} has no catalogs yet. Create the first one.</p>
  } else {
    body = (
      <table className="ct-table">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col" className="ct-col-created">Created</th>
            <th scope="col" className="ct-col-actions"><span className="fc-visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {catalogs.data.map((c) => (
            <tr key={c.id}>
              <td>
                <div className="ct-name"><span className="ct-name__title">{c.name}</span></div>
                <p className={`ct-description${c.description ? '' : ' ct-description--none'}`}>
                  {c.description || 'No description'}
                </p>
                <Link className="ct-manage" to={`/categories?catalog=${encodeURIComponent(c.id)}`}
                  aria-label={`Manage categories of ${c.name}`}>
                  Manage categories
                </Link>
              </td>
              <td className="ct-col-created">{formatDate(c.createdAt)}</td>
              <td className="ct-col-actions">
                <div className="ct-actions">
                  <button type="button" className="ct-icon-button" aria-label={`Edit ${c.name}`} title="Edit"
                    onClick={() => setEditing(c)}>
                    <EditIcon />
                  </button>
                  <button type="button" className="ct-icon-button" aria-label={`Delete ${c.name}`} title="Delete"
                    onClick={() => setDeleting(c)}>
                    <DeleteIcon />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  const count = catalogs.data?.length
  return (
    <section className={`ct-card${className ? ` ${className}` : ''}`} aria-labelledby="ct-title">
      <header className="ct-header">
        <div>
          <h2 id="ct-title" className="ct-header__title">Catalogs</h2>
          <p className="ct-header__count" aria-live="polite">
            {catalogs.isFetching && !catalogs.isPending ? (
              <><span className="fc-spinner" aria-hidden="true" /> Updating…</>
            ) : (
              count !== undefined && `${count} ${count === 1 ? 'catalog' : 'catalogs'} in ${workspaceName}`
            )}
          </p>
        </div>
        <Button icon={<PlusIcon />} onClick={() => setEditing('new')} disabled={!workspaceId || catalogs.isPending}>
          New catalog
        </Button>
      </header>

      {notice && (
        <div className="ct-notice" role="status">
          <span>{notice}</span>
          <button type="button" className="ct-notice__dismiss" aria-label="Dismiss" onClick={() => setNotice(null)}>×</button>
        </div>
      )}
      {/* A failed refresh keeps the last list on screen and says so here. */}
      {catalogs.isError && catalogs.data && (
        <p className="ct-refresh-error" role="alert">
          Couldn't refresh the list: {errorMessage(catalogs.error)}{' '}
          <button type="button" className="ct-link" onClick={() => void catalogs.refetch()}>Try again</button>
        </p>
      )}

      <div className="ct-body">{body}</div>

      <CatalogFormModal
        target={editing}
        workspaceId={workspaceId}
        existing={catalogs.data ?? []}
        onClose={() => setEditing(null)}
        onSaved={(saved) => {
          setNotice(editing === 'new' ? `${saved.name} was created.` : `Changes to ${saved.name} were saved.`)
          setEditing(null)
        }}
      />
      {deleting && (
        <DeleteCatalogModal
          catalog={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={(deleted) => {
            setNotice(`${deleted.name} was deleted.`)
            setDeleting(null)
          }}
        />
      )}
    </section>
  )
}
