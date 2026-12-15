import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { checkScreenshot, SCREENSHOT_TYPES } from '../lib/screenshots'
import { ALERT, PRIMARY_BUTTON, SECONDARY_BUTTON } from '../lib/styles'
import {
  AI_TOOLS,
  isMissingDepartment,
  loadDepartments,
  type ScreenshotChange,
  type UseCaseInput,
} from '../lib/useCases'
import { Field } from './FormField'
import LoadError from './LoadError'
import ScreenshotPreview from './ScreenshotPreview'
import { useLoad } from './useLoad'

/** What the user typed or chose, in the order of the fields. */
type Values = Record<keyof UseCaseInput, string>
type Errors = Partial<Values>

const EMPTY: Values = {
  title: '',
  problem: '',
  ai_tool: '',
  department_id: '',
  hours_saved_per_week: '',
}

/** Returns the values to save, or a message for each invalid field. */
function check(values: Values): { input: UseCaseInput } | { errors: Errors } {
  const errors: Errors = {}
  const title = values.title.trim()
  const problem = values.problem.trim()
  const ai_tool = AI_TOOLS.find((tool) => tool === values.ai_tool)
  const hours = values.hours_saved_per_week.trim()

  if (!title) errors.title = 'Enter a title.'
  if (!problem) errors.problem = 'Describe the problem it solves.'
  if (!ai_tool) errors.ai_tool = 'Choose an AI tool.'
  if (!values.department_id) errors.department_id = 'Choose a department.'
  // The browser reports text in a number field as empty.
  if (!hours || !Number.isFinite(Number(hours))) {
    errors.hours_saved_per_week = 'Enter the hours as a number, such as 1.5.'
  } else if (Number(hours) < 0) {
    errors.hours_saved_per_week = 'Enter 0 or more hours.'
  }

  if (!ai_tool || Object.keys(errors).length > 0) return { errors }
  return {
    input: {
      title,
      problem,
      ai_tool,
      department_id: values.department_id,
      hours_saved_per_week: Number(hours),
    },
  }
}

interface UseCaseFormProps {
  /** The saved values when editing. */
  initial?: UseCaseInput
  /** The path of the saved screenshot when editing. */
  initialScreenshot?: string | null
  submitLabel: string
  /** Shown on the list after saving. */
  successNotice: string
  /** Returns false when the use case no longer exists. */
  onSave: (input: UseCaseInput, screenshot: ScreenshotChange) => Promise<boolean>
  onMissing?: () => void
}

/** The shared form for creating and editing a use case. */
export default function UseCaseForm({
  initial,
  initialScreenshot,
  submitLabel,
  successNotice,
  onSave,
  onMissing,
}: UseCaseFormProps) {
  const departments = useLoad(loadDepartments)
  const navigate = useNavigate()
  const [values, setValues] = useState<Values>(
    initial
      ? { ...initial, hours_saved_per_week: String(initial.hours_saved_per_week) }
      : EMPTY,
  )
  const [errors, setErrors] = useState<Errors>({})
  const [screenshot, setScreenshot] = useState<File | null>(null)
  const [screenshotError, setScreenshotError] = useState<string>()
  const [isRemovingScreenshot, setIsRemovingScreenshot] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)
  const [isPending, setIsPending] = useState(false)
  // State updates too late to stop a second submit in the same moment.
  const isRunning = useRef(false)
  const isOpen = useRef(false)
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])

  const options = departments.status === 'ready' ? departments.data : []
  const canSubmit = options.length > 0

  const focusField = (name: string) =>
    form.current?.querySelector<HTMLElement>(`[name="${name}"]`)?.focus()

  const field = (name: keyof Values) => ({
    name,
    value: values[name],
    onChange: ({ target }: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [name]: target.value })),
  })

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isRunning.current || !canSubmit) return

    const result = check(values)
    const fileError = screenshot ? (checkScreenshot(screenshot) ?? undefined) : undefined
    setHasFailed(false)
    setScreenshotError(fileError)
    if ('errors' in result || fileError) {
      const fieldErrors = 'errors' in result ? result.errors : {}
      setErrors(fieldErrors)
      const firstInvalid = Object.keys(EMPTY).find((name) => name in fieldErrors)
      focusField(firstInvalid ?? 'screenshot')
      return
    }
    setErrors({})

    const change: ScreenshotChange = screenshot
      ? { action: 'replace', file: screenshot }
      : isRemovingScreenshot
        ? { action: 'remove' }
        : { action: 'keep' }

    isRunning.current = true
    setIsPending(true)
    try {
      const wasFound = await onSave(result.input, change)
      // The user may have left the page while it was saving.
      if (!isOpen.current) return
      if (wasFound) {
        navigate('/use-cases', { replace: true, state: { notice: successNotice } })
      } else {
        onMissing?.()
      }
    } catch (error) {
      if (!isOpen.current) return
      console.error('The use case could not be saved', error)
      if (isMissingDepartment(error)) {
        setValues((current) => ({ ...current, department_id: '' }))
        setErrors({ department_id: 'This department no longer exists. Choose another one.' })
        departments.reload()
        focusField('department_id')
      } else {
        setHasFailed(true)
      }
      setIsPending(false)
      isRunning.current = false
    }
  }

  return (
    <form ref={form} noValidate onSubmit={handleSubmit} className="mt-6 max-w-xl space-y-4">
      {hasFailed && (
        <p role="alert" className={ALERT}>
          The use case could not be saved. Check your connection and try again. If this keeps
          happening, log out and log in again.
        </p>
      )}
      <Field label="Title" error={errors.title}>
        {(control) => <input type="text" {...field('title')} {...control} />}
      </Field>
      <Field label="Problem it solves" error={errors.problem}>
        {(control) => <textarea rows={5} {...field('problem')} {...control} />}
      </Field>
      <Field label="AI tool" error={errors.ai_tool}>
        {(control) => (
          <select {...field('ai_tool')} {...control}>
            <option value="">Choose an AI tool</option>
            {AI_TOOLS.map((tool) => (
              <option key={tool}>{tool}</option>
            ))}
          </select>
        )}
      </Field>
      <Field
        label="Department"
        error={errors.department_id}
        hint={departments.status === 'loading' ? 'Loading departments…' : undefined}
      >
        {(control) => (
          <select {...field('department_id')} {...control}>
            <option value="">Choose a department</option>
            {options.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </Field>
      {departments.status === 'error' && (
        <LoadError
          message="The departments could not be loaded, so you cannot save yet."
          onRetry={() => {
            departments.reload()
            // The button that had the focus disappears.
            focusField('department_id')
          }}
        />
      )}
      {departments.status === 'ready' && options.length === 0 && (
        <p role="alert" className={ALERT}>
          There are no departments yet, so you cannot save. Please contact the administrator.
        </p>
      )}
      <Field label="Hours saved per week" error={errors.hours_saved_per_week}>
        {(control) => (
          <input
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            {...field('hours_saved_per_week')}
            {...control}
          />
        )}
      </Field>
      {initialScreenshot && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Current screenshot</p>
          {isRemovingScreenshot ? (
            <p className="text-sm text-zinc-400">The screenshot will be removed when you save.</p>
          ) : (
            <ScreenshotPreview path={initialScreenshot} title={initial?.title ?? ''} />
          )}
          <button
            type="button"
            onClick={() => setIsRemovingScreenshot((removing) => !removing)}
            className={`${SECONDARY_BUTTON} block`}
          >
            {isRemovingScreenshot ? 'Keep screenshot' : 'Remove screenshot'}
          </button>
        </div>
      )}
      <Field
        label="Screenshot (optional)"
        error={screenshotError}
        hint={`PNG, JPG, WebP or GIF, up to 5 MB.${initialScreenshot ? ' A new image replaces the current one.' : ''}`}
      >
        {({ className, ...control }) => (
          <input
            type="file"
            name="screenshot"
            accept={SCREENSHOT_TYPES.join(',')}
            onChange={({ target }) => {
              const file = target.files?.[0] ?? null
              setScreenshot(file)
              setScreenshotError(file ? (checkScreenshot(file) ?? undefined) : undefined)
            }}
            {...control}
            aria-required={undefined}
            className={`${className} text-sm file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-1 file:text-zinc-100`}
          />
        )}
      </Field>
      <div className="flex flex-wrap gap-2">
        {/* aria-disabled instead of disabled, which would drop keyboard focus. */}
        <button type="submit" aria-disabled={isPending || !canSubmit} className={PRIMARY_BUTTON}>
          {isPending ? 'Saving…' : submitLabel}
        </button>
        <Link to="/use-cases" className={SECONDARY_BUTTON}>
          Cancel
        </Link>
      </div>
    </form>
  )
}
