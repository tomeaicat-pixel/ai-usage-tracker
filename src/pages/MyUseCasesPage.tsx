import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useUserId } from '../components/AuthProvider'
import LoadError from '../components/LoadError'
import Loading from '../components/Loading'
import UseCaseItem from '../components/UseCaseItem'
import { useLoad } from '../components/useLoad'
import { PRIMARY_BUTTON } from '../lib/styles'
import { deleteUseCase, loadOwnUseCases } from '../lib/useCases'

export default function MyUseCasesPage() {
  const userId = useUserId()
  const useCases = useLoad(loadOwnUseCases, userId)
  const [deletedIds, setDeletedIds] = useState<string[]>([])
  const [notice, setNotice] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const location = useLocation()
  const navigate = useNavigate()

  // The form passes its success message along. It is removed from the history
  // entry, so that a refresh does not show it again.
  useEffect(() => {
    const message: unknown = location.state?.notice
    if (typeof message !== 'string') return
    setNotice(message)
    navigate(location.pathname, { replace: true, state: null })
  }, [location, navigate])

  const handleDelete = async (id: string) => {
    setNotice('')
    await deleteUseCase(userId, id)
    setDeletedIds((ids) => [...ids, id])
    setNotice('Use case deleted.')
    // The button that had the focus is gone.
    heading.current?.focus()
  }

  const items =
    useCases.status === 'ready' ? useCases.data.filter(({ id }) => !deletedIds.includes(id)) : []

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">
          My use cases
        </h1>
        <Link to="/use-cases/new" className={PRIMARY_BUTTON}>
          Add use case
        </Link>
      </div>

      {/* Always present, because screen readers announce only changes inside it. */}
      <p role="status" className="mt-4 text-green-800">
        {notice}
      </p>

      <div className="mt-6">
        {useCases.status === 'loading' && <Loading />}
        {useCases.status === 'error' && (
          <LoadError message="Your use cases could not be loaded." onRetry={useCases.reload} />
        )}
        {useCases.status === 'ready' && items.length === 0 && (
          <p className="text-slate-600">
            You have no use cases yet. Add the first one to show how AI saves you time at work.
          </p>
        )}
        {items.length > 0 && (
          <ul className="space-y-4">
            {items.map((useCase) => (
              <UseCaseItem
                key={useCase.id}
                useCase={useCase}
                onDelete={() => handleDelete(useCase.id)}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
