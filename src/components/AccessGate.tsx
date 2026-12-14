import { Navigate, Outlet } from 'react-router'
import { PRIMARY_BUTTON } from '../lib/styles'
import { useAuth } from './AuthProvider'

/**
 * Shows the nested routes only to the right visitors and redirects the others:
 * "guest" is logged out, "user" is anyone logged in, "manager" is managers only.
 */
export default function AccessGate({ allow }: { allow: 'guest' | 'user' | 'manager' }) {
  const auth = useAuth()

  if (auth.status === 'loading') {
    return (
      <p role="status" className="text-slate-600">
        Loading…
      </p>
    )
  }

  if (auth.status === 'error') {
    return (
      <div role="alert">
        <h1 className="text-2xl font-semibold">Your account could not be loaded</h1>
        <p className="mt-2 text-slate-600">
          Check your connection and try again. If this keeps happening, log out or contact the
          administrator.
        </p>
        <button type="button" onClick={auth.retry} className={`${PRIMARY_BUTTON} mt-4`}>
          Try again
        </button>
      </div>
    )
  }

  if (auth.status === 'signedOut') {
    return allow === 'guest' ? <Outlet /> : <Navigate to="/login" replace />
  }

  const isAllowed = allow === 'user' || (allow === 'manager' && auth.role === 'manager')
  return isAllowed ? <Outlet /> : <Navigate to="/use-cases" replace />
}
