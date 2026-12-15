import { getSupabase } from './supabase'
import {
  loadDepartments,
  STATUSES,
  type AiTool,
  type Department,
  type Status,
} from './useCases'

/**
 * Rows asked for per request: Supabase's default row limit. The project's
 * limit may be lower, so loading never relies on a short page to stop.
 */
export const PAGE_SIZE = 1000

/** A use case with only the columns the dashboard numbers need. */
export interface DashboardUseCase {
  status: Status
  ai_tool: AiTool
  department_id: string
  hours_saved_per_week: number
}

export interface DashboardData {
  useCases: DashboardUseCase[]
  departments: Department[]
}

/**
 * Every use case, page by page until a page comes back empty. Not filtered by
 * user on purpose: managers count everyone's use cases, and the database
 * returns only their own to anyone else. A failed page throws, so the page
 * never shows numbers from part of the data.
 */
async function loadAllUseCases(): Promise<DashboardUseCase[]> {
  const useCases: DashboardUseCase[] = []
  for (;;) {
    const from = useCases.length
    const { data, error } = await getSupabase()
      .from('use_cases')
      .select('status, ai_tool, department_id, hours_saved_per_week')
      // A fixed order keeps the pages from overlapping or skipping rows.
      .order('id')
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    if (data.length === 0) return useCases
    useCases.push(...data)
  }
}

export async function loadDashboardData(): Promise<DashboardData> {
  const [useCases, departments] = await Promise.all([loadAllUseCases(), loadDepartments()])
  return { useCases, departments }
}

const HOURS = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

/** Up to two decimals without trailing zeros: 1.25, 3, and 0.3 for 0.1 + 0.2. */
export function formatHours(hours: number): string {
  return HOURS.format(hours)
}

/** The status of use cases whose hours count. Typed, so a typo fails the build. */
const IN_USE: Status = 'In use'

const isInUse = (useCase: DashboardUseCase) => useCase.status === IN_USE

/** Hours saved per week of all use cases with status In use. */
export function totalInUseHours(useCases: DashboardUseCase[]): number {
  return useCases
    .filter(isInUse)
    .reduce((sum, { hours_saved_per_week }) => sum + hours_saved_per_week, 0)
}

/** Whether any use case has status In use. */
export function hasInUse(useCases: DashboardUseCase[]): boolean {
  return useCases.some(isInUse)
}

/** The number of use cases for every status, in the shared order, zeros included. */
export function countByStatus(
  useCases: DashboardUseCase[],
): { status: Status; count: number }[] {
  return STATUSES.map((status) => ({
    status,
    count: useCases.filter((useCase) => useCase.status === status).length,
  }))
}
