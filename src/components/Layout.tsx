import { Link, Outlet, useMatch } from 'react-router'

const REPOSITORY_URL = 'https://github.com/tomeaicat-pixel/ai-usage-tracker'

const NAV_ITEMS = [
  { to: '/use-cases', label: 'My use cases' },
  { to: '/review', label: 'Manager review' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/login', label: 'Login' },
  { to: '/signup', label: 'Sign-up' },
]

const FOCUS_RING =
  'rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700'

// NavLink would also mark unknown child paths such as /use-cases/unknown as
// current, and its "end" option misses trailing slashes. useMatch handles both.
function NavItem({ to, label }: { to: string; label: string }) {
  const isCurrent = useMatch(to) !== null

  return (
    <Link
      to={to}
      aria-current={isCurrent ? 'page' : undefined}
      className={`${FOCUS_RING} inline-block px-3 py-2 text-sm font-medium ${
        isCurrent
          ? 'bg-slate-900 text-white'
          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
      }`}
    >
      {label}
    </Link>
  )
}

export default function Layout() {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
          <Link to="/" className={`${FOCUS_RING} text-lg font-semibold`}>
            AI Use-Case Tracker
          </Link>
          <nav aria-label="Main">
            <ul className="-mx-3 flex flex-wrap gap-1 sm:mx-0">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavItem {...item} />
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-4 text-sm">
          <a
            href={REPOSITORY_URL}
            className={`${FOCUS_RING} text-slate-700 underline hover:text-slate-900`}
          >
            GitHub repository
          </a>
        </div>
      </footer>
    </div>
  )
}
