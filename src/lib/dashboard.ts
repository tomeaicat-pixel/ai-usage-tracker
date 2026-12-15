import { getSupabase } from './supabase'
import {
  AI_TOOLS,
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

// Compared as shown, so floating point noise cannot break a tie.
const roundHours = (hours: number) => Math.round(hours * 100) / 100

/**
 * Hours and number of use cases In use for every department, zeros included,
 * by the department on the use case. Sorted by hours, highest first, then by
 * name. The hours add up to totalInUseHours.
 */
export function hoursByDepartment(
  useCases: DashboardUseCase[],
  departments: Department[],
): { name: string; hours: number; count: number }[] {
  const rows = departments.map(({ id, name }) => {
    const inUse = useCases.filter((useCase) => isInUse(useCase) && useCase.department_id === id)
    return { name, hours: totalInUseHours(inUse), count: inUse.length }
  })
  return rows.sort(
    (a, b) => roundHours(b.hours) - roundHours(a.hours) || a.name.localeCompare(b.name),
  )
}

/**
 * The number of use cases of every status for every AI tool, zeros included.
 * Sorted by count, highest first. The sort is stable, so ties keep the order
 * of AI_TOOLS.
 */
export function rankTools(useCases: DashboardUseCase[]): { tool: AiTool; count: number }[] {
  return AI_TOOLS.map((tool) => ({
    tool,
    count: useCases.filter((useCase) => useCase.ai_tool === tool).length,
  })).sort((a, b) => b.count - a.count)
}
