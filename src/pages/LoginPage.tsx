import { useState } from 'react'
import { Link } from 'react-router'
import AuthForm from '../components/AuthForm'
import { logIn } from '../lib/auth'
import { DEMO_MANAGER } from '../lib/demo'
import { SECONDARY_BUTTON, TEXT_LINK } from '../lib/styles'

const DEMO_VALUES = { email: DEMO_MANAGER.email, password: DEMO_MANAGER.password }

export default function LoginPage() {
  // Each fill-in starts a new form, which also clears earlier errors.
  const [fillCount, setFillCount] = useState(0)

  return (
    <>
      <h1 className="text-2xl font-semibold">Login</h1>
      <AuthForm
        key={fillCount}
        initialValues={fillCount > 0 ? DEMO_VALUES : undefined}
        form="login"
        fields={[
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
          {
            name: 'password',
            label: 'Password',
            type: 'password',
            autoComplete: 'current-password',
          },
        ]}
        submitLabel="Log in"
        pendingLabel="Logging in…"
        // Only checks that both are filled in. Supabase decides the rest, so a
        // later change to the password rules cannot lock anyone out here.
        validate={({ email, password }) => ({
          email: email.trim() ? undefined : 'Enter your email address.',
          password: password ? undefined : 'Enter your password.',
        })}
        onSubmit={({ email, password }) => logIn(email, password)}
      />
      <p className="mt-6 text-zinc-400">
        No account yet?{' '}
        <Link to="/signup" className={TEXT_LINK}>
          Create an account
        </Link>
      </p>
      <aside
        aria-labelledby="demo-manager-heading"
        className="mt-8 max-w-md rounded-2xl border border-lime-300/30 bg-zinc-900 px-5 py-4"
      >
        <h2 id="demo-manager-heading" className="font-semibold">
          Demo manager account
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Log in with this account to test the manager role.
        </p>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-zinc-400">Email</dt>
          <dd className="font-mono break-all select-all">{DEMO_MANAGER.email}</dd>
          <dt className="text-zinc-400">Password</dt>
          <dd className="font-mono break-all select-all">{DEMO_MANAGER.password}</dd>
        </dl>
        <button
          type="button"
          onClick={() => setFillCount((count) => count + 1)}
          className={`${SECONDARY_BUTTON} mt-3`}
        >
          Fill in demo manager login
        </button>
      </aside>
    </>
  )
}
