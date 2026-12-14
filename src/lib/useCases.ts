import { getSupabase } from './supabase'

/** Must match the check constraint on use_cases.ai_tool. */
export const AI_TOOLS = ['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other'] as const

export type AiTool = (typeof AI_TOOLS)[number]

/** Must match the check constraint on use_cases.status. */
export const STATUSES = ['Idea', 'Testing', 'In use', 'Rejected'] as const

export type Status = (typeof STATUSES)[number]

/** The fields that the author of a use case fills in. */
export interface UseCaseInput {
  title: string
  problem: string
  ai_tool: AiTool
  department_id: string
  hours_saved_per_week: number
}

export interface UseCaseListItem {
  id: string
  title: string
  ai_tool: AiTool
  hours_saved_per_week: number
  status: Status
  manager_comment: string | null
}

export interface Department {
  id: string
  name: string
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

// Every function below that reads or changes existing use cases filters by
// user, because managers can reach the rows of others.

/** The user's own use cases, newest first. */
export async function loadOwnUseCases(userId: string): Promise<UseCaseListItem[]> {
  const { data, error } = await getSupabase()
    .from('use_cases')
    .select('id, title, ai_tool, hours_saved_per_week, status, manager_comment')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

/** Returns null when the user has no use case with this id. */
export async function loadOwnUseCase(userId: string, id: string): Promise<UseCaseInput | null> {
  // The database answers an invalid id with an error, not with "no rows".
  if (!UUID.test(id)) return null

  const { data, error } = await getSupabase()
    .from('use_cases')
    .select('title, problem, ai_tool, department_id, hours_saved_per_week')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function createUseCase(userId: string, input: UseCaseInput): Promise<void> {
  const { error } = await getSupabase()
    .from('use_cases')
    .insert({ ...input, user_id: userId })
  if (error) throw error
}

/** Returns false when the user no longer has a use case with this id. */
export async function updateUseCase(
  userId: string,
  id: string,
  input: UseCaseInput,
): Promise<boolean> {
  const { data, error } = await getSupabase()
    .from('use_cases')
    .update(input)
    .eq('id', id)
    .eq('user_id', userId)
    // Without the changed row, a missing use case would look like a success.
    .select('id')
    .maybeSingle()
  if (error) throw error
  return data !== null
}

/** Also succeeds when the use case is already gone. */
export async function deleteUseCase(userId: string, id: string): Promise<void> {
  const { error } = await getSupabase()
    .from('use_cases')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw error
}

export async function loadDepartments(): Promise<Department[]> {
  const { data, error } = await getSupabase().from('departments').select('id, name').order('name')
  if (error) throw error
  return data
}

/** The chosen department was removed after the form loaded it. */
export function isMissingDepartment(error: unknown): boolean {
  const FOREIGN_KEY_VIOLATION = '23503'
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === FOREIGN_KEY_VIOLATION
  )
}
