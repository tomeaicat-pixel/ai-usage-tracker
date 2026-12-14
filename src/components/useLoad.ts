import { useEffect, useState } from 'react'

type LoadState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

const LOADING = { status: 'loading' } as const

/**
 * Loads data when the component opens, and again when an argument changes.
 * Define "load" outside the component, because a new function also reloads.
 */
export function useLoad<Args extends string[], T>(
  load: (...args: Args) => Promise<T>,
  ...args: Args
): LoadState<T> & { reload: () => void } {
  const [state, setState] = useState<LoadState<T>>(LOADING)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let isCurrent = true
    load(...args).then(
      (data) => {
        if (isCurrent) setState({ status: 'ready', data })
      },
      (error: unknown) => {
        console.error('Loading failed', error)
        if (isCurrent) setState({ status: 'error' })
      },
    )
    return () => {
      isCurrent = false
      setState(LOADING)
    }
  }, [load, attempt, ...args])

  return { ...state, reload: () => setAttempt((count) => count + 1) }
}
