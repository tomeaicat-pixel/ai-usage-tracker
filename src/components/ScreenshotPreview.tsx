import { useState } from 'react'
import { loadScreenshotUrl } from '../lib/screenshots'
import { FOCUS_RING, SECONDARY_BUTTON } from '../lib/styles'
import { useLoad } from './useLoad'

interface ScreenshotPreviewProps {
  path: string
  /** The title of the use case, for the link's name. */
  title: string
}

/** A small image of a use case's screenshot that opens the full image in a new tab. */
export default function ScreenshotPreview({ path, title }: ScreenshotPreviewProps) {
  const url = useLoad(loadScreenshotUrl, path)
  // The link expires after an hour, or the file may be gone.
  const [failedUrl, setFailedUrl] = useState<string>()

  if (url.status === 'loading') {
    return <p className="text-sm text-zinc-400">Loading screenshot…</p>
  }

  if (url.status === 'error' || url.data === failedUrl) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <p className="text-zinc-400">The screenshot could not be loaded.</p>
        <button type="button" onClick={url.reload} className={SECONDARY_BUTTON}>
          Try again <span className="sr-only">to load the screenshot of {title}</span>
        </button>
      </div>
    )
  }

  return (
    <a
      href={url.data}
      target="_blank"
      rel="noreferrer"
      className={`${FOCUS_RING} inline-block`}
    >
      <img
        src={url.data}
        alt={`Screenshot of ${title}`}
        onError={() => setFailedUrl(url.data)}
        className="max-h-40 max-w-full rounded-lg border border-white/10 object-contain"
      />
      <span className="sr-only"> (opens the full image in a new tab)</span>
    </a>
  )
}
