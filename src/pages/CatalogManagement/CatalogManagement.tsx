import { CatalogManagementPanel } from '../../components/CatalogManagementPanel'
import { PageHeader } from '../../layout/PageHeader'

/** Hosts the catalog management panel. */
export function CatalogManagement() {
  return (
    <>
      <PageHeader title="Catalogs" description="Create, edit and delete the catalogs of the current workspace." />
      <CatalogManagementPanel />
    </>
  )
}
