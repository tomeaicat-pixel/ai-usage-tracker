import { useUserId } from '../components/AuthProvider'
import DashboardCard, { CardNote, CardTable, CardValue } from '../components/DashboardCard'
import LoadError from '../components/LoadError'
import Loading from '../components/Loading'
import { useLoad } from '../components/useLoad'
import {
  countByStatus,
  formatHours,
  hasInUse,
  hoursByDepartment,
  loadDashboardData,
  rankTools,
  totalInUseHours,
  type DashboardData,
} from '../lib/dashboard'

// The user id only makes the page load again for another login.
const load = (_userId: string) => loadDashboardData()

function Cards({ useCases, departments }: DashboardData) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <DashboardCard
        title="Hours saved per week"
        label="Sum of hours saved per week of all use cases with status In use."
      >
        <CardValue>{formatHours(totalInUseHours(useCases))}</CardValue>
        {!hasInUse(useCases) && <CardNote>No use cases are in use yet.</CardNote>}
      </DashboardCard>
      <DashboardCard
        title="Use cases by status"
        label="Number of use cases of all employees, by status."
      >
        <CardTable
          headers={['Status', 'Use cases']}
          rows={countByStatus(useCases).map(({ status, count }) => [status, String(count)])}
        />
      </DashboardCard>
      <DashboardCard
        title="Hours saved by department"
        label="Hours saved per week of use cases with status In use, by the department on the use case. Adds up to the total."
      >
        {departments.length === 0 ? (
          <CardNote>There are no departments yet.</CardNote>
        ) : (
          <CardTable
            headers={['Department', 'Hours saved per week', 'Use cases In use']}
            rows={hoursByDepartment(useCases, departments).map(({ name, hours, count }) => [
              name,
              formatHours(hours),
              String(count),
            ])}
          />
        )}
      </DashboardCard>
      <DashboardCard
        title="Most used AI tools"
        label="Number of use cases per AI tool, counting every status, most used first."
      >
        <CardTable
          headers={['AI tool', 'Use cases']}
          rows={rankTools(useCases).map(({ tool, count }) => [tool, String(count)])}
        />
      </DashboardCard>
    </div>
  )
}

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
          <Cards {...data.data} />
        )}
      </div>
    </>
  )
}
