import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useUserId } from '../components/AuthProvider'
import LoadError from '../components/LoadError'
import Loading from '../components/Loading'
import UseCaseForm from '../components/UseCaseForm'
import { useLoad } from '../components/useLoad'
import { TEXT_LINK } from '../lib/styles'
import { loadOwnUseCase, updateUseCase } from '../lib/useCases'

export default function EditUseCasePage() {
  const { id = '' } = useParams()
  const userId = useUserId()
  const useCase = useLoad(loadOwnUseCase, userId, id)
  // The id that turned out to be gone when saving.
  const [missingId, setMissingId] = useState<string>()

  // The same message for someone else's use case, so that it reveals nothing.
  if (missingId === id || (useCase.status === 'ready' && !useCase.data)) {
    return (
      <div role="alert">
        <h1 className="text-2xl font-semibold">Use case not found</h1>
        <p className="mt-2 text-zinc-400">You have no use case at this address.</p>
        <Link to="/use-cases" className={`${TEXT_LINK} mt-4 inline-block`}>
          Back to My use cases
        </Link>
      </div>
    )
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Edit use case</h1>
      {useCase.status === 'ready' && useCase.data ? (
        <UseCaseForm
          initial={useCase.data}
          initialScreenshot={useCase.data.screenshot_path}
          submitLabel="Save changes"
          successNotice="Use case saved."
          onSave={(input, screenshot) =>
            updateUseCase(userId, id, input, screenshot, useCase.data?.screenshot_path ?? null)
          }
          onMissing={() => setMissingId(id)}
        />
      ) : (
        <div className="mt-6">
          {useCase.status === 'error' ? (
            <LoadError message="The use case could not be loaded." onRetry={useCase.reload} />
          ) : (
            <Loading />
          )}
        </div>
      )}
    </>
  )
}
