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

type Result<T extends (...args: never[]) => Promise<{ error: unknown }>> = Promise<
  Omit<Awaited<ReturnType<T>>, 'error'> & { error: Error | null }
>

/** The requests the app makes. Override one to simulate a failure or a delay. */
export const requests = {
  signUp: vi.fn<(credentials: Credentials) => Result<typeof signUpDefault>>(),
  logIn: vi.fn<(credentials: Credentials) => Result<typeof logInDefault>>(),
  signOut: vi.fn<typeof signOutDefault>(),
  readRole: vi.fn<typeof readRoleDefault>(),
}

export function resetSupabase() {
  accounts.clear()
  roles.clear()
  listeners.clear()
  storedUser = null
  setupError = null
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
  from: (table: string) => ({
    select: (_columns: string) => ({
      eq: (column: string, value: string) => ({
        maybeSingle: () => {
          if (table !== 'profiles' || column !== 'id') throw new Error('Unexpected query')
          return requests.readRole(value)
        },
      }),
    }),
  }),
}

export function getSupabase() {
  if (setupError) throw setupError
  return client
}
