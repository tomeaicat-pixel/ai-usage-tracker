import { useId, useState } from 'react'
import { useUserId } from '../components/AuthProvider'
import LoadError from '../components/LoadError'
import Loading from '../components/Loading'
import ReviewItem, { type Draft } from '../components/ReviewItem'
import { useLoad } from '../components/useLoad'
import { INPUT, SECONDARY_BUTTON } from '../lib/styles'
import {
  loadReviewData,
  saveReview,
  STATUSES,
  type Review,
  type Status,
} from '../lib/useCases'

// The user id only makes the page load again for another login.
const load = (_userId: string) => loadReviewData()

export default function ManagerReviewPage() {
  const data = useLoad(load, useUserId())
  const id = useId()
  const [statusFilter, setStatusFilter] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  // Kept here, because an item that a filter hides loses its own state.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [saved, setSaved] = useState<Record<string, Review>>({})
  // Saved while listed. They stay visible until a filter changes.
  const [pinnedIds, setPinnedIds] = useState<string[]>([])

  const isFiltered = statusFilter !== '' || departmentFilter !== ''

  const setFilters = (status: string, department: string) => {
    setStatusFilter(status)
    setDepartmentFilter(department)
    setPinnedIds([])
  }

  const handleSave = async (useCaseId: string, status: Status, comment: string | null) => {
    const review = { status, manager_comment: comment }
    const wasFound = await saveReview(useCaseId, review)
    if (wasFound) {
      setSaved((current) => ({ ...current, [useCaseId]: review }))
      setDrafts(({ [useCaseId]: _saved, ...others }) => others)
      setPinnedIds((ids) => [...ids, useCaseId])
    }
    return wasFound
  }

  if (data.status !== 'ready') {
    return (
      <>
        <h1 className="text-2xl font-semibold">Manager review</h1>
        <div className="mt-6">
          {data.status === 'loading' ? (
            <Loading />
          ) : (
            <LoadError message="The use cases could not be loaded." onRetry={data.reload} />
          )}
        </div>
      </>
    )
  }

  const { departments } = data.data
  const departmentNames = new Map(departments.map(({ id, name }) => [id, name]))
  const useCases = data.data.useCases.map((item) => ({ ...item, ...saved[item.id] }))
  const items = useCases.filter(
    (item) =>
      pinnedIds.includes(item.id) ||
      ((!statusFilter || item.status === statusFilter) &&
        (!departmentFilter || item.department_id === departmentFilter)),
  )

  const clearButton = (
    <button type="button" onClick={() => setFilters('', '')} className={SECONDARY_BUTTON}>
      Clear filters
    </button>
  )

  return (
    <>
      <h1 className="text-2xl font-semibold">Manager review</h1>

      {useCases.length === 0 ? (
        <p className="mt-6 text-slate-600">
          There are no use cases yet. They appear here as soon as employees add them.
        </p>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-end gap-4">
            <div className="w-full sm:w-48">
              <label htmlFor={`${id}-status`} className="block text-sm font-medium">
                Filter by status
              </label>
              <select
                id={`${id}-status`}
                value={statusFilter}
                onChange={({ target }) => setFilters(target.value, departmentFilter)}
                className={INPUT}
              >
                <option value="">All statuses</option>
                {STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </div>
            <div className="w-full sm:w-48">
              <label htmlFor={`${id}-department`} className="block text-sm font-medium">
                Filter by department
              </label>
              <select
                id={`${id}-department`}
                value={departmentFilter}
                onChange={({ target }) => setFilters(statusFilter, target.value)}
                className={INPUT}
              >
                <option value="">All departments</option>
                {departments.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            {isFiltered && clearButton}
          </div>

          {/* Always present, because screen readers announce only changes inside it. */}
          <p role="status" className="mt-4 text-sm text-slate-600">
            {items.length === 1 ? '1 use case' : `${items.length} use cases`}
          </p>

          {items.length === 0 ? (
            <div className="mt-4 space-y-4">
              <p className="text-slate-600">No use cases match these filters.</p>
              {clearButton}
            </div>
          ) : (
            <ul className="mt-4 space-y-4">
              {items.map((item) => (
                <ReviewItem
                  key={item.id}
                  item={item}
                  departmentName={departmentNames.get(item.department_id) ?? 'Unknown department'}
                  draft={drafts[item.id]}
                  onDraftChange={(draft) =>
                    setDrafts((current) => ({ ...current, [item.id]: draft }))
                  }
                  onSave={(status, comment) => handleSave(item.id, status, comment)}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}
