import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { describeAuthError, SETUP_MESSAGE, type AuthFailure } from '../lib/auth'
import { ALERT, PRIMARY_BUTTON, TEXT_LINK } from '../lib/styles'
import { useAuth } from './AuthProvider'
import FormField, { PasswordField } from './FormField'

interface Field<Name extends string> {
  name: Name
  label: string
  type: 'text' | 'email' | 'password'
  autoComplete: string
  hint?: string
}

interface AuthFormProps<Name extends string> {
  form: 'login' | 'signup'
  fields: Field<Name>[]
  submitLabel: string
  pendingLabel: string
  /** Returns a message for each invalid field. */
  validate: (values: Record<Name, string>) => Partial<Record<Name, string>>
  /** Resolves with null on success. AccessGate then leaves the page. */
  onSubmit: (values: Record<Name, string>) => Promise<AuthFailure | null>
  /** Values the fields start with. Give the form a new key to apply new ones. */
  initialValues?: Partial<Record<Name, string>>
}

/** The shared behaviour of the login and sign-up forms. */
export default function AuthForm<Name extends string>({
  form,
  fields,
  submitLabel,
  pendingLabel,
  validate,
  onSubmit,
  initialValues,
}: AuthFormProps<Name>) {
  const auth = useAuth()
  const setupFailed = auth.status === 'signedOut' && auth.setupFailed
  const [errors, setErrors] = useState<Partial<Record<Name, string>>>({})
  const [failure, setFailure] = useState<AuthFailure | null>(null)
  const [isPending, setIsPending] = useState(false)
  // State updates too late to stop a second submit in the same moment.
  const isRunning = useRef(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isRunning.current || setupFailed) return

    const element = event.currentTarget
    const data = new FormData(element)
    const values = Object.fromEntries(
      fields.map(({ name }) => [name, String(data.get(name) ?? '')]),
    ) as Record<Name, string>

    const invalid = validate(values)
    setErrors(invalid)
    setFailure(null)
    const firstInvalid = fields.find(({ name }) => invalid[name])
    if (firstInvalid) {
      element.querySelector<HTMLInputElement>(`[name="${firstInvalid.name}"]`)?.focus()
      return
    }

    isRunning.current = true
    setIsPending(true)
    const result = await onSubmit(values).catch((error: unknown) => describeAuthError(error, form))
    // After a success, the form stays locked until the next page opens.
    if (result) {
      setFailure(result)
      setIsPending(false)
      isRunning.current = false
    }
  }

  const alert = setupFailed ? { message: SETUP_MESSAGE } : failure

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-6 max-w-sm space-y-4">
      {alert && (
        <p role="alert" className={ALERT}>
          {alert.message}
          {alert.suggestLogin && (
            <>
              {' '}
              <Link to="/login" className={TEXT_LINK}>
                Log in instead
              </Link>
            </>
          )}
        </p>
      )}
      {fields.map(({ type, ...field }) => {
        const props = {
          ...field,
          defaultValue: initialValues?.[field.name],
          error: errors[field.name],
        }
        return type === 'password' ? (
          <PasswordField key={field.name} {...props} />
        ) : (
          <FormField key={field.name} type={type} {...props} />
        )
      })}
      {/* aria-disabled instead of disabled, which would drop keyboard focus. */}
      <button type="submit" aria-disabled={isPending || setupFailed} className={PRIMARY_BUTTON}>
        {isPending ? pendingLabel : submitLabel}
      </button>
    </form>
  )
}
