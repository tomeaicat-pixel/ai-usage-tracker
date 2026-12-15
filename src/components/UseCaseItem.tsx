import { useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ALERT, PRIMARY_BUTTON, SECONDARY_BUTTON, PANEL, statusBadge } from '../lib/styles'
import type { UseCaseListItem } from '../lib/useCases'
import ScreenshotPreview from './ScreenshotPreview'

interface UseCaseItemProps {
  useCase: UseCaseListItem
  /** Rejects when the use case could not be deleted. */
  onDelete: () => Promise<void>
}

export default function UseCaseItem({ useCase, onDelete }: UseCaseItemProps) {
  const { id, title, ai_tool, hours_saved_per_week, status, manager_comment, screenshot_path } =
    useCase
  const questionId = useId()
  const [isConfirming, setIsConfirming] = useState(false)
  const [wasCancelled, setWasCancelled] = useState(false)
  const [isPending, setIsPending] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)
  // State updates too late to stop a second click in the same moment.
  const isRunning = useRef(false)

  const handleDelete = async () => {
    if (isRunning.current) return
    isRunning.current = true
    setIsPending(true)
    setHasFailed(false)
    try {
      await onDelete()
    } catch (error) {
      console.error('The use case could not be deleted', error)
      setHasFailed(true)
      setIsPending(false)
      isRunning.current = false
    }
  }

  const handleCancel = () => {
    if (isRunning.current) return
    setIsConfirming(false)
    setWasCancelled(true)
    setHasFailed(false)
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
          <dt className="text-zinc-400">AI tool:</dt>
          <dd>{ai_tool}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-zinc-400">Hours saved per week:</dt>
          <dd className="wrap-anywhere">{hours_saved_per_week}</dd>
        </div>
        {manager_comment?.trim() && (
          <div className="w-full">
            <dt className="text-zinc-400">Manager comment:</dt>
            <dd className="whitespace-pre-line wrap-anywhere">{manager_comment}</dd>
          </div>
        )}
      </dl>

      {screenshot_path && (
        <div className="mt-3">
          <ScreenshotPreview path={screenshot_path} title={title} />
        </div>
      )}

      {isConfirming ? (
        <div role="group" aria-labelledby={questionId} className="mt-4 space-y-3">
          <p id={questionId} className="wrap-anywhere">
            Delete “{title}”? This cannot be undone.
          </p>
          {hasFailed && (
            <p role="alert" className={ALERT}>
              The use case could not be deleted. Check your connection and try again.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {/* aria-disabled instead of disabled, which would drop keyboard focus. */}
            <button
              type="button"
              aria-disabled={isPending}
              onClick={handleDelete}
              className={PRIMARY_BUTTON}
            >
              {isPending ? 'Deleting…' : 'Delete permanently'}
            </button>
            <button
              type="button"
              autoFocus
              aria-disabled={isPending}
              onClick={handleCancel}
              className={SECONDARY_BUTTON}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={`/use-cases/${id}/edit`} className={SECONDARY_BUTTON}>
            Edit <span className="sr-only">{title}</span>
          </Link>
          <button
            type="button"
            // Returns the focus here after cancelling, but not when the page opens.
            autoFocus={wasCancelled}
            onClick={() => setIsConfirming(true)}
            className={SECONDARY_BUTTON}
          >
            Delete <span className="sr-only">{title}</span>
          </button>
        </div>
      )}
    </li>
  )
}
