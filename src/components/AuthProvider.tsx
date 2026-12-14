import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { loadRole } from '../lib/auth'
import type { Role } from '../lib/roles'
import { getSupabase } from '../lib/supabase'

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut'; setupFailed: boolean }
  /** Logged in, but the role could not be loaded. */
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; userId: string; role: Role }

const AuthContext = createContext<AuthState | null>(null)

/** The current user and role. The database, not this, protects the data. */
export function useAuth(): AuthState {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside AuthProvider')
  return auth
}

/** The current user's id, for pages that AccessGate shows only when logged in. */
export function useUserId(): string {
  const auth = useAuth()
  if (auth.status !== 'ready') throw new Error('useUserId must be used behind AccessGate')
  return auth.userId
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  // undefined until Supabase has checked for a stored session.
  const [userId, setUserId] = useState<string | null>()
  const [setupFailed, setSetupFailed] = useState(false)
  // role is null when loading it failed.
  const [loaded, setLoaded] = useState<{ userId: string; role: Role | null }>()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    try {
      // Reports the stored session first, then every change, also from other
      // tabs. Calling Supabase inside this callback can deadlock, so the role is
      // loaded in the effect below.
      const { data } = getSupabase().auth.onAuthStateChange((_event, session) => {
        setUserId(session?.user.id ?? null)
      })
      return () => data.subscription.unsubscribe()
    } catch (error) {
      console.error(error)
      setSetupFailed(true)
      setUserId(null)
    }
  }, [])

  useEffect(() => {
    if (!userId) return
    let isCurrent = true
    loadRole(userId).then(
      (role) => {
        if (isCurrent) setLoaded({ userId, role })
      },
      (error: unknown) => {
        console.error('The role could not be loaded', error)
        if (isCurrent) setLoaded({ userId, role: null })
      },
    )
    return () => {
      isCurrent = false
      setLoaded(undefined)
    }
  }, [userId, attempt])

  let state: AuthState
  if (userId === null) {
    state = { status: 'signedOut', setupFailed }
  } else if (userId === undefined || loaded?.userId !== userId) {
    // Comparing ids keeps one user's role from ever applying to the next.
    state = { status: 'loading' }
  } else if (loaded.role === null) {
    state = { status: 'error', retry: () => setAttempt((count) => count + 1) }
  } else {
    state = { status: 'ready', userId, role: loaded.role }
  }

  return <AuthContext value={state}>{children}</AuthContext>
}
