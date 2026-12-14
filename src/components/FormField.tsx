import { useId, type ComponentProps, type ReactNode } from 'react'
import { INPUT } from '../lib/styles'

interface FieldProps {
  label: string
  hint?: string
  error?: string
}

/** What connects an input, textarea or select to its label and messages. */
interface ControlProps {
  id: string
  className: string
  'aria-required': true
  'aria-invalid': true | undefined
  'aria-describedby': string | undefined
}

/** A label, hint and error around any kind of form control. */
export function Field({
  label,
  hint,
  error,
  children,
}: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        className: INPUT,
        'aria-required': true,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': [errorId, hintId].filter(Boolean).join(' ') || undefined,
      })}
      {hint && (
        <p id={hintId} className="mt-1 text-sm text-slate-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}

export default function FormField({
  label,
  hint,
  error,
  ...input
}: FieldProps & ComponentProps<'input'>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => <input {...input} {...control} />}
    </Field>
  )
}
