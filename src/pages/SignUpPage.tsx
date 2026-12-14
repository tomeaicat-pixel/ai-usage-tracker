import { Link } from 'react-router'
import AuthForm from '../components/AuthForm'
import { MIN_PASSWORD_LENGTH, signUp } from '../lib/auth'
import { TEXT_LINK } from '../lib/styles'

const PASSWORD_RULE = `At least ${MIN_PASSWORD_LENGTH} characters.`

function checkEmail(email: string): string | undefined {
  if (!email.trim()) return 'Enter your email address.'
  // Catches typing mistakes only. Supabase makes the final decision.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Enter a valid email address, such as name@example.com.'
  }
}

function checkPassword(password: string): string | undefined {
  if (!password) return 'Enter a password.'
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `The password is too short. Use at least ${MIN_PASSWORD_LENGTH} characters.`
  }
}

export default function SignUpPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Sign-up</h1>
      <AuthForm
        form="signup"
        fields={[
          { name: 'fullName', label: 'Full name', type: 'text', autoComplete: 'name' },
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
          {
            name: 'password',
            label: 'Password',
            type: 'password',
            autoComplete: 'new-password',
            hint: PASSWORD_RULE,
          },
        ]}
        submitLabel="Sign up"
        pendingLabel="Signing up…"
        validate={({ fullName, email, password }) => ({
          fullName: fullName.trim() ? undefined : 'Enter your full name.',
          email: checkEmail(email),
          password: checkPassword(password),
        })}
        onSubmit={({ fullName, email, password }) => signUp(fullName, email, password)}
      />
      <p className="mt-6 text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className={TEXT_LINK}>
          Log in
        </Link>
      </p>
    </>
  )
}
