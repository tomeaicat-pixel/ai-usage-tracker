import { useUserId } from '../components/AuthProvider'
import UseCaseForm from '../components/UseCaseForm'
import { createUseCase } from '../lib/useCases'

export default function NewUseCasePage() {
  const userId = useUserId()

  return (
    <>
      <h1 className="text-2xl font-semibold">Add use case</h1>
      <UseCaseForm
        submitLabel="Add use case"
        successNotice="Use case added."
        onSave={async (input, screenshot) => {
          await createUseCase(
            userId,
            input,
            screenshot.action === 'replace' ? screenshot.file : undefined,
          )
          return true
        }}
      />
    </>
  )
}
