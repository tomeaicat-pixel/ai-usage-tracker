import { useId, useRef, useState, type FormEvent } from 'react'
import { ALERT, INPUT, PRIMARY_BUTTON, PANEL, statusBadge } from '../lib/styles'
import {
  checkComment,
  MAX_COMMENT_LENGTH,
  STATUSES,
  type ReviewItem as Item,
  type Status,
} from '../lib/useCases'
import ScreenshotPreview from './ScreenshotPreview'

/** What the manager has chosen and typed, but not saved yet. */
export interface Draft {
  status: Status
  comment: string
}

interface ReviewItemProps {
  /** With the values saved on this page already applied. */
  item: Item
  departmentName: string
  /** Unsaved changes, kept by the page while a filter hides this item. */
  draft: Draft | undefined
  onDraftChange: (draft: Draft) => void
  /** Returns false when the use case no longer exists. Rejects when saving failed. */
  onSave: (status: Status, comment: string | null) => Promise<boolean>
}

type Result = 'saved' | 'missing' | 'failed' | null

export default function ReviewItem({
  item,
  departmentName,
  draft,
  onDraftChange,
  onSave,
}: ReviewItemProps) {
  const { title, problem, ai_tool, hours_saved_per_week, status, manager_comment } = item
  const id = useId()
  const [result, setResult] = useState<Result>(null)
  const [error, setError] = useState('')
  const [isPending, setIsPending] = useState(false)
  // State updates too late to stop a second click in the same moment.
  const isRunning = useRef(false)

  const values = draft ?? { status, comment: manager_comment ?? '' }
  const checked = checkComment(values.comment)
  const hasChanges =
    values.status !== status || !('value' in checked) || checked.value !== manager_comment
  const length = values.comment.trim().length
  const author = item.author_name?.trim() || 'No name'

  const change = (next: Partial<Draft>) => {
    setResult(null)
    setError('')
    onDraftChange({ ...values, ...next })
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isRunning.current || !hasChanges) return
    if ('error' in checked) {
      setError(checked.error)
      document.getElementById(`${id}-comment`)?.focus()
      return
    }

    isRunning.current = true
    setIsPending(true)
    setResult(null)
    try {
      setResult((await onSave(values.status, checked.value)) ? 'saved' : 'missing')
    } catch (saveError) {
      console.error('The review could not be saved', saveError)
      setResult('failed')
    } finally {
      setIsPending(false)
      isRunning.current = false
    }
  }

  return (
    <li className={PANEL}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="min-w-0 text-lg font-semibold wrap-anywhere">{title}</h2>
        <p className={statusBadge(status)}>
          <span className="sr-only">Status: </span>
          {status}
        </p>
      </div>

      <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <div className="flex gap-1">
          <dt className="text-zinc-400">Author:</dt>
          <dd className="wrap-anywhere">{author}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-zinc-400">AI tool:</dt>
          <dd>{ai_tool}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-zinc-400">Department:</dt>
          <dd className="wrap-anywhere">{departmentName}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-zinc-400">Hours saved per week:</dt>
          <dd className="wrap-anywhere">{hours_saved_per_week}</dd>
        </div>
        <div className="w-full">
          <dt className="text-zinc-400">Problem:</dt>
          <dd className="whitespace-pre-line wrap-anywhere">{problem}</dd>
        </div>
        {manager_comment?.trim() && (
          <div className="w-full">
            <dt className="text-zinc-400">Manager comment:</dt>
            <dd className="whitespace-pre-line wrap-anywhere">{manager_comment}</dd>
          </div>
        )}
      </dl>

      {item.screenshot_path && (
        <div className="mt-3">
          <ScreenshotPreview path={item.screenshot_path} title={title} />
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmit}
        className="mt-4 space-y-3 border-t border-white/10 pt-4"
      >
        <div>
          <label htmlFor={`${id}-status`} className="block text-sm font-medium">
            Status <span className="sr-only">for {title}</span>
          </label>
          <select
            id={`${id}-status`}
            value={values.status}
            onChange={({ target }) =>
              change({ status: STATUSES.find((known) => known === target.value) ?? status })
            }
            className={`${INPUT} sm:max-w-xs`}
          >
            {STATUSES.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-comment`} className="block text-sm font-medium">
            Comment <span className="sr-only">for {title}</span> (optional)
          </label>
          <textarea
            id={`${id}-comment`}
            rows={3}
            value={values.comment}
            onChange={({ target }) => change({ comment: target.value })}
            aria-invalid={error ? true : undefined}
            aria-describedby={[error && `${id}-error`, `${id}-count`].filter(Boolean).join(' ')}
            className={INPUT}
          />
          <p
            id={`${id}-count`}
            className={`mt-1 text-sm ${length > MAX_COMMENT_LENGTH ? 'text-red-400' : 'text-zinc-400'}`}
          >
            {length} / {MAX_COMMENT_LENGTH} characters
          </p>
          {error && (
            <p id={`${id}-error`} className="mt-1 text-sm text-red-400">
              {error}
            </p>
          )}
        </div>

        {result === 'failed' && (
          <p role="alert" className={ALERT}>
            The review could not be saved. Check your connection and try again.
          </p>
        )}
        {result === 'missing' && (
          <p role="alert" className={ALERT}>
            This use case no longer exists, or you can no longer review it. Reload the page to see
            the current list.
          </p>
        )}
        {/* Always present, because screen readers announce only changes inside it. */}
        <p role="status" className="text-sm text-lime-300">
          {result === 'saved' ? 'Review saved.' : ''}
        </p>

        {/* aria-disabled instead of disabled, which would drop keyboard focus. */}
        <button
          type="submit"
          aria-disabled={isPending || !hasChanges}
          className={PRIMARY_BUTTON}
        >
          {isPending ? 'Saving…' : 'Save review'} <span className="sr-only">for {title}</span>
        </button>
      </form>
    </li>
  )
}
