import { Link } from 'react-router'
import AuthForm from '../components/AuthForm'
import { logIn } from '../lib/auth'
import { TEXT_LINK } from '../lib/styles'

export default function LoginPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Login</h1>
      <AuthForm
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
      <p className="mt-6 text-slate-600">
        No account yet?{' '}
        <Link to="/signup" className={TEXT_LINK}>
          Create an account
        </Link>
      </p>
    </>
  )
}
