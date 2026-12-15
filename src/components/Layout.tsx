import { Link, Outlet, useMatch, useNavigate } from 'react-router'
import { logOut } from '../lib/auth'
import { FOCUS_RING } from '../lib/styles'
import { useAuth, type AuthState } from './AuthProvider'

const REPOSITORY_URL = 'https://github.com/tomeaicat-pixel/ai-usage-tracker'

const GUEST_ITEMS = [
  { to: '/login', label: 'Login' },
  { to: '/signup', label: 'Sign-up' },
]
const EMPLOYEE_ITEMS = [{ to: '/use-cases', label: 'My use cases' }]
const MANAGER_ITEMS = [
  ...EMPLOYEE_ITEMS,
  { to: '/review', label: 'Manager review' },
  { to: '/dashboard', label: 'Dashboard' },
]

function navItems(auth: AuthState) {
  if (auth.status === 'signedOut') return GUEST_ITEMS
  if (auth.status === 'ready') return auth.role === 'manager' ? MANAGER_ITEMS : EMPLOYEE_ITEMS
  return []
}

const NAV_ITEM = `${FOCUS_RING} inline-block rounded-full px-3 py-2 text-sm font-medium sm:px-4`
const NAV_ITEM_IDLE = 'text-zinc-300 hover:bg-white/10 hover:text-white'

// NavLink would also mark unknown child paths such as /use-cases/unknown as
// current, and its "end" option misses trailing slashes. useMatch handles both.
function NavItem({ to, label }: { to: string; label: string }) {
  const isCurrent = useMatch(to) !== null

  return (
    <Link
      to={to}
      aria-current={isCurrent ? 'page' : undefined}
      className={`${NAV_ITEM} ${isCurrent ? 'bg-lime-300 text-zinc-950' : NAV_ITEM_IDLE}`}
    >
      {label}
    </Link>
  )
}

export default function Layout() {
  const auth = useAuth()
  const navigate = useNavigate()
  const isLoggedIn = auth.status === 'ready' || auth.status === 'error'

  const handleLogOut = async () => {
    await logOut()
    // Protected pages redirect by themselves, but the not-found page does not.
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-dvh flex-col bg-zinc-950 text-zinc-100">
      <header className="border-b border-white/10 bg-zinc-950">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
          <Link
            to="/"
            className={`${FOCUS_RING} flex items-center gap-2 text-lg font-semibold tracking-tight`}
          >
            <span aria-hidden="true" className="size-2.5 rounded-full bg-lime-300" />
            AI Use-Case Tracker
          </Link>
          <nav aria-label="Main">
            <ul className="-mx-3 flex flex-wrap gap-1 sm:mx-0">
              {navItems(auth).map((item) => (
                <li key={item.to}>
                  <NavItem {...item} />
                </li>
              ))}
              {isLoggedIn && (
                <li>
                  <button
                    type="button"
                    onClick={handleLogOut}
                    className={`${NAV_ITEM} ${NAV_ITEM_IDLE} cursor-pointer`}
                  >
                    Log out
                  </button>
                </li>
              )}
            </ul>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-white/10 bg-zinc-950">
        <div className="mx-auto max-w-5xl px-4 py-4 text-sm">
          <a
            href={REPOSITORY_URL}
            className={`${FOCUS_RING} text-zinc-400 underline underline-offset-2 hover:text-lime-300`}
          >
            GitHub repository
          </a>
        </div>
      </footer>
    </div>
  )
}
