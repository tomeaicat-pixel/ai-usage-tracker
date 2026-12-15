import { AuthApiError } from '@supabase/supabase-js'
import { vi } from 'vitest'

/**
 * A simulated Supabase client. Use it in a test file with:
 *   vi.mock('../src/lib/supabase', () => import('./helpers/supabase'))
 * and call resetSupabase() before each test.
 */

interface Account {
  id: string
  password: string
}
type Session = { user: { id: string } } | null
type Listener = (event: string, session: Session) => void

const accounts = new Map<string, Account>()
/** Roles in the profiles table, by user id. Delete one to lose the profile. */
export const roles = new Map<string, string>()
/** Full names in the profiles table, by user id. */
export const names = new Map<string, string>()
const listeners = new Set<Listener>()
let storedUser: string | null = null
let setupError: Error | null = null

const currentSession = (): Session => (storedUser ? { user: { id: storedUser } } : null)

/** Changes the session and reports it, the way another browser tab would. */
export function setSession(userId: string | null) {
  storedUser = userId
  const event = userId ? 'SIGNED_IN' : 'SIGNED_OUT'
  for (const listener of listeners) listener(event, currentSession())
}

export function addAccount(email: string, password: string, role = 'employee'): string {
  const id = `id-of-${email}`
  accounts.set(email, { id, password })
  roles.set(id, role)
  return id
}

/** Starts the test with a session that is already stored in the browser. */
export function storeSession(role: 'employee' | 'manager'): string {
  storedUser = addAccount(`${role}@example.com`, 'password', role)
  return storedUser
}

interface Credentials {
  email: string
  password: string
  options?: unknown
}

const signUpDefault = async ({ email, password }: Credentials) => {
  if (accounts.has(email)) {
    const error = new AuthApiError('raw text', 422, 'user_already_exists')
    return { data: { session: null as Session }, error }
  }
  setSession(addAccount(email, password))
  return { data: { session: currentSession() }, error: null }
}

const logInDefault = async ({ email, password }: Credentials) => {
  const account = accounts.get(email)
  if (account?.password !== password) {
    const error = new AuthApiError('raw text', 400, 'invalid_credentials')
    return { data: { session: null as Session }, error }
  }
  setSession(account.id)
  return { data: { session: currentSession() }, error: null }
}

const signOutDefault = async (_options: { scope: string }) => {
  setSession(null)
  return { error: null as Error | null }
}

const readRoleDefault = async (userId: string) => {
  const role = roles.get(userId)
  return { data: role ? { role } : null, error: null as Error | null }
}

export type Row = Record<string, unknown>
type Table = 'use_cases' | 'departments'

/**
 * The rows in the database. Every request can reach all of them, like a
 * manager's, so a request that forgets to filter by user makes a test fail.
 */
export const tables: Record<Table, Row[]> = { use_cases: [], departments: [] }

interface DataRequest {
  table: Table
  action: 'select' | 'insert' | 'update' | 'delete'
  values?: Row
  filters: Row
  /** The columns asked for, the last ones when select() was called twice. */
  columns?: string
  /** The rows asked for with range(), both ends included. */
  range?: { from: number; to: number }
}
interface DataResponse {
  data: Row[] | null
  error: unknown
}

/**
 * The most rows one response returns, like the server's row limit. Lower it to
 * simulate a project whose limit is below the app's page size.
 */
export const limits = { maxRows: 1000 }

const dataDefault = async ({
  table,
  action,
  values,
  filters,
  columns,
}: DataRequest): Promise<DataResponse> => {
  const matches = (row: Row) =>
    Object.entries(filters).every(([column, value]) => row[column] === value)

  if (action === 'insert') {
    tables[table].push({
      id: crypto.randomUUID(),
      status: 'Idea',
      manager_comment: null,
      created_at: new Date().toISOString(),
      ...values,
    })
    return { data: null, error: null }
  }
  const found = tables[table].filter(matches)
  if (action === 'update') for (const row of found) Object.assign(row, values)
  if (action === 'delete') tables[table] = tables[table].filter((row) => !matches(row))
  // Like the real client, embeds the author for "author:profiles(full_name)".
  const withAuthor = action === 'select' && columns?.includes('author:profiles(full_name)')
  const copy = (row: Row) =>
    withAuthor
      ? { ...row, author: { full_name: names.get(String(row.user_id)) ?? null } }
      : { ...row }
  return { data: found.map(copy), error: null }
}

/** Collects a request the way the real client does, and sends it when awaited. */
class QueryBuilder implements PromiseLike<DataResponse> {
  private request: DataRequest
  private sortBy?: { column: string; ascending: boolean }

  constructor(table: Table) {
    this.request = { table, action: 'select', filters: {} }
  }

  // Also used after update(), where it only asks for the changed rows.
  select(columns: string) {
    this.request.columns = columns
    return this
  }
  insert(values: Row) {
    return this.change('insert', values)
  }
  update(values: Row) {
    return this.change('update', values)
  }
  delete() {
    return this.change('delete')
  }
  range(from: number, to: number) {
    this.request.range = { from, to }
    return this
  }
  eq(column: string, value: unknown) {
    this.request.filters[column] = value
    return this
  }
  order(column: string, { ascending = true } = {}) {
    this.sortBy = { column, ascending }
    return this
  }
  async maybeSingle() {
    const { data, error } = await this
    if (data && data.length > 1) throw new Error('More than one row')
    return { data: data?.[0] ?? null, error }
  }
  then<A = DataResponse, B = never>(
    onResolve?: ((response: DataResponse) => A | PromiseLike<A>) | null,
    onReject?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): Promise<A | B> {
    return this.send().then(onResolve, onReject)
  }

  private change(action: DataRequest['action'], values?: Row) {
    this.request = { ...this.request, action, values }
    return this
  }
  private async send(): Promise<DataResponse> {
    const { data, error } = await requests.data(this.request)
    if (!data) return { data, error }
    let rows = data
    if (this.sortBy) {
      const { column, ascending } = this.sortBy
      const sorted = rows.toSorted((a, b) => String(a[column]).localeCompare(String(b[column])))
      rows = ascending ? sorted : sorted.reverse()
    }
    // Like PostgREST: the asked range, then cut to the server's row limit.
    const { range } = this.request
    if (range) rows = rows.slice(range.from, range.to + 1)
    if (this.request.action === 'select') rows = rows.slice(0, limits.maxRows)
    return { data: rows, error }
  }
}

/** The files in Storage, by bucket and path. */
export const files = new Map<string, File>()

type StorageRequest =
  | { action: 'upload'; bucket: string; path: string; file: File }
  | { action: 'remove'; bucket: string; paths: string[] }
  | { action: 'signedUrl'; bucket: string; path: string }

interface StorageResponse {
  data: { signedUrl: string } | null
  error: Error | null
}

const storageDefault = async (request: StorageRequest): Promise<StorageResponse> => {
  const key = (path: string) => `${request.bucket}/${path}`
  if (request.action === 'upload') {
    if (files.has(key(request.path))) return { data: null, error: new Error('Duplicate') }
    files.set(key(request.path), request.file)
    return { data: null, error: null }
  }
  if (request.action === 'remove') {
    for (const path of request.paths) files.delete(key(path))
    return { data: null, error: null }
  }
  if (!files.has(key(request.path))) return { data: null, error: new Error('Not found') }
  return { data: { signedUrl: `https://storage.test/${key(request.path)}?token=1` }, error: null }
}

type Result<T extends (...args: never[]) => Promise<{ error: unknown }>> = Promise<
  Omit<Awaited<ReturnType<T>>, 'error'> & { error: Error | null }
>

/** The requests the app makes. Override one to simulate a failure or a delay. */
export const requests = {
  signUp: vi.fn<(credentials: Credentials) => Result<typeof signUpDefault>>(),
  logIn: vi.fn<(credentials: Credentials) => Result<typeof logInDefault>>(),
  signOut: vi.fn<typeof signOutDefault>(),
  readRole: vi.fn<typeof readRoleDefault>(),
  /** Every request to the use_cases and departments tables. */
  data: vi.fn<typeof dataDefault>(),
  /** Every request to Storage. */
  storage: vi.fn<typeof storageDefault>(),
}

export function resetSupabase() {
  accounts.clear()
  roles.clear()
  names.clear()
  listeners.clear()
  storedUser = null
  setupError = null
  tables.use_cases = []
  tables.departments = []
  files.clear()
  requests.storage.mockReset().mockImplementation(storageDefault)
  limits.maxRows = 1000
  requests.data.mockReset().mockImplementation(dataDefault)
  requests.signUp.mockReset().mockImplementation(signUpDefault)
  requests.logIn.mockReset().mockImplementation(logInDefault)
  requests.signOut.mockReset().mockImplementation(signOutDefault)
  requests.readRole.mockReset().mockImplementation(readRoleDefault)
}

/** Behaves as if the environment variables were missing. */
export function removeSetup() {
  setupError = new Error('Missing environment variable VITE_SUPABASE_URL')
}

const client = {
  auth: {
    signUp: (credentials: Credentials) => requests.signUp(credentials),
    signInWithPassword: (credentials: Credentials) => requests.logIn(credentials),
    signOut: (options: { scope: string }) => requests.signOut(options),
    onAuthStateChange: (listener: Listener) => {
      listeners.add(listener)
      // Like the real client, reports the stored session a moment later.
      queueMicrotask(() => {
        if (listeners.has(listener)) listener('INITIAL_SESSION', currentSession())
      })
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } }
    },
  },
  storage: {
    from: (bucket: string) => ({
      upload: (path: string, file: File, _options?: unknown) =>
        requests.storage({ action: 'upload', bucket, path, file }),
      remove: (paths: string[]) => requests.storage({ action: 'remove', bucket, paths }),
      createSignedUrl: async (path: string, _seconds: number) => {
        const { data, error } = await requests.storage({ action: 'signedUrl', bucket, path })
        return error ? { data: null, error } : { data: data as { signedUrl: string }, error }
      },
    }),
  },
  from: (table: string) => {
    if (table === 'use_cases' || table === 'departments') return new QueryBuilder(table)
    return {
      select: (_columns: string) => ({
        eq: (column: string, value: string) => ({
          maybeSingle: () => {
            if (table !== 'profiles' || column !== 'id') throw new Error('Unexpected query')
            return requests.readRole(value)
          },
        }),
      }),
    }
  },
}

export function getSupabase() {
  if (setupError) throw setupError
  return client
}
