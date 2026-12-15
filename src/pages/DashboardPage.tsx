import { useUserId } from '../components/AuthProvider'
import LoadError from '../components/LoadError'
import Loading from '../components/Loading'
import { useLoad } from '../components/useLoad'
import { loadDashboardData } from '../lib/dashboard'

// The user id only makes the page load again for another login.
const load = (_userId: string) => loadDashboardData()

export default function DashboardPage() {
  const data = useLoad(load, useUserId())

  return (
    <>
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <div className="mt-6">
        {data.status === 'loading' ? (
          <Loading />
        ) : data.status === 'error' ? (
          <LoadError message="The dashboard could not be loaded." onRetry={data.reload} />
        ) : data.data.useCases.length === 0 ? (
          <p className="text-slate-600">
            There are no use cases yet. The numbers appear here as soon as employees add them.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2" />
        )}
      </div>
    </>
  )
}
