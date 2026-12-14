import { PRIMARY_BUTTON } from '../lib/styles'

export default function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert">
      <p className="text-slate-600">{message} Check your connection and try again.</p>
      <button type="button" onClick={onRetry} className={`${PRIMARY_BUTTON} mt-4`}>
        Try again
      </button>
    </div>
  )
}
