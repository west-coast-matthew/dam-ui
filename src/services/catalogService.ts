import { ApiError, apiRequest, isApiEnabled } from './apiClient'
import { dropMockCatalog, mockCategorySnapshot } from './categoryService'
import { randomId } from '../utils/randomId'

// Catalog service. A workspace holds catalogs, and each catalog holds its own categories and assets.
// When REACT_APP_API_URL is set it calls dam-api's /catalogs; otherwise it emulates the
// API with catalogs held in memory (reset on reload).
// Callers only depend on these signatures.

/** Mirrors the API's CatalogInstanceDto. */
export interface CatalogRecord {
  id: string
  workspaceId: string
  name: string
  /** Empty string when there is none. */
  description: string
  /** ISO date-time. */
  createdAt: string
}

/** Fields a create or update sends. A catalog can't change workspace. */
export type CatalogInput = Pick<CatalogRecord, 'name' | 'description'>

/** Same limits as the API's Catalog entity. */
export const CATALOG_NAME_MAX_LENGTH = 255
export const CATALOG_DESCRIPTION_MAX_LENGTH = 2000

/** Thrown when a request is refused. Its message is safe to show. */
export class CatalogServiceError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CatalogServiceError'
  }
}

interface CatalogDto {
  id: string
  workspaceId: string
  name: string
  description: string | null
  createdAt: string
}

const fromDto = (dto: CatalogDto): CatalogRecord => ({ ...dto, description: dto.description ?? '' })

const byName = (a: CatalogRecord, b: CatalogRecord) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })

const MOCK_LATENCY_MS = 600

/** Mock catalogs: every workspace has a main catalog, and the default workspace also has an archive. */
function mockCatalogs(workspaceId: string): CatalogRecord[] {
  const createdAt = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
  const main: CatalogRecord = { id: `${workspaceId}:main`, workspaceId, name: 'Main catalog', description: 'Created during installation.', createdAt }
  if (workspaceId !== 'default') return [main]
  return [main, { id: `${workspaceId}:archive`, workspaceId, name: 'Archive', description: 'Retired campaigns.', createdAt }]
}

const mockStore = new Map<string, CatalogRecord[]>()

function mockCatalogsOf(workspaceId: string): CatalogRecord[] {
  let list = mockStore.get(workspaceId)
  if (!list) {
    list = mockCatalogs(workspaceId)
    mockStore.set(workspaceId, list)
  }
  return list
}

const network = () => new Promise<void>((resolve) => setTimeout(resolve, MOCK_LATENCY_MS))

function findMock(id: string): CatalogRecord {
  const found = [...mockStore.values()].flat().find((c) => c.id === id)
  if (!found) throw new CatalogServiceError('That catalog no longer exists.')
  return found
}

/** The API answers 409 for a name used by any catalog, whichever workspace it is in. */
function assertUniqueName(name: string) {
  if ([...mockStore.values()].flat().some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    throw new CatalogServiceError(`A catalog named '${name}' already exists.`)
  }
}

function clean(input: CatalogInput): CatalogInput {
  const name = input.name.trim()
  const description = input.description.trim()
  if (!name) throw new CatalogServiceError('Catalog name is required.')
  if (name.length > CATALOG_NAME_MAX_LENGTH) {
    throw new CatalogServiceError(`Catalog name must be at most ${CATALOG_NAME_MAX_LENGTH} characters.`)
  }
  if (description.length > CATALOG_DESCRIPTION_MAX_LENGTH) {
    throw new CatalogServiceError(`Catalog description must be at most ${CATALOG_DESCRIPTION_MAX_LENGTH} characters.`)
  }
  return { name, description }
}

/** Turns API refusals (400, 404, 409) into CatalogServiceErrors so the UI shows their message. */
async function viaApi<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call()
  } catch (err) {
    if (err instanceof ApiError && err.status >= 400 && err.status < 500) throw new CatalogServiceError(err.message)
    throw err
  }
}

const catalogPath = (id: string) => `/catalogs/${encodeURIComponent(id)}`

/** GET /catalogs?workspaceId=: the workspace's catalogs, sorted by name. */
export async function listCatalogs(workspaceId: string): Promise<CatalogRecord[]> {
  if (!isApiEnabled()) {
    await network()
    return mockCatalogsOf(workspaceId).map((c) => ({ ...c })).sort(byName)
  }
  const list = await viaApi(() => apiRequest<CatalogDto[]>(`/catalogs?workspaceId=${encodeURIComponent(workspaceId)}`))
  return list.map(fromDto).sort(byName)
}

/** POST /catalogs: the API gives the new catalog its default category. */
export async function createCatalog(workspaceId: string, input: CatalogInput): Promise<CatalogRecord> {
  const data = clean(input)
  if (isApiEnabled()) {
    return fromDto(await viaApi(() => apiRequest<CatalogDto>('/catalogs', { method: 'POST', body: { workspaceId, ...data } })))
  }
  await network()
  const list = mockCatalogsOf(workspaceId)
  assertUniqueName(data.name)
  const catalog: CatalogRecord = { ...data, id: randomId(), workspaceId, createdAt: new Date().toISOString() }
  mockStore.set(workspaceId, [...list, catalog])
  return { ...catalog }
}

/** PUT /catalogs/{id}: replaces the name and description. */
export async function updateCatalog(id: string, input: CatalogInput): Promise<CatalogRecord> {
  const data = clean(input)
  if (isApiEnabled()) {
    return fromDto(await viaApi(() => apiRequest<CatalogDto>(catalogPath(id), { method: 'PUT', body: data })))
  }
  await network()
  const old = findMock(id)
  // The sample catalogs of different workspaces share a name, so an unchanged name isn't checked.
  if (data.name.toLowerCase() !== old.name.toLowerCase()) assertUniqueName(data.name)
  const next = { ...old, ...data }
  mockStore.set(old.workspaceId, mockCatalogsOf(old.workspaceId).map((c) => (c.id === id ? next : c)))
  return { ...next }
}

/** DELETE /catalogs/{id}: refused (409) while the catalog has assets or lightboxes. */
export async function deleteCatalog(id: string): Promise<void> {
  if (isApiEnabled()) {
    await viaApi(() => apiRequest<void>(catalogPath(id), { method: 'DELETE' }))
    return
  }
  await network()
  const catalog = findMock(id)
  if (mockCategorySnapshot(id).some((c) => c.assetCount > 0)) {
    throw new CatalogServiceError(`Catalog '${catalog.name}' still has assets; delete them first.`)
  }
  mockStore.set(catalog.workspaceId, mockCatalogsOf(catalog.workspaceId).filter((c) => c.id !== id))
  dropMockCatalog(id)
}
