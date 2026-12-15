import { removeScreenshot, uploadScreenshot } from './screenshots'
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
  screenshot_path: string | null
}

/** A use case on its edit page. */
export interface EditableUseCase extends UseCaseInput {
  screenshot_path: string | null
}

/** What happens to the screenshot when a use case is saved. */
export type ScreenshotChange =
  | { action: 'keep' }
  | { action: 'remove' }
  | { action: 'replace'; file: File }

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
    .select('id, title, ai_tool, hours_saved_per_week, status, manager_comment, screenshot_path')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

/** Returns null when the user has no use case with this id. */
export async function loadOwnUseCase(
  userId: string,
  id: string,
): Promise<EditableUseCase | null> {
  // The database answers an invalid id with an error, not with "no rows".
  if (!UUID.test(id)) return null

  const { data, error } = await getSupabase()
    .from('use_cases')
    .select('title, problem, ai_tool, department_id, hours_saved_per_week, screenshot_path')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

/** Uploads the screenshot first, and deletes it again when the use case is not saved. */
export async function createUseCase(
  userId: string,
  input: UseCaseInput,
  screenshot?: File,
): Promise<void> {
  const screenshot_path = screenshot ? await uploadScreenshot(userId, screenshot) : null
  try {
    const { error } = await getSupabase()
      .from('use_cases')
      .insert({ ...input, screenshot_path, user_id: userId })
    if (error) throw error
  } catch (error) {
    await removeScreenshot(screenshot_path)
    throw error
  }
}

/**
 * Returns false when the user no longer has a use case with this id. Deletes
 * the screenshot that is no longer attached afterwards: the old one when it
 * was replaced or removed, the new one when saving did not work.
 */
export async function updateUseCase(
  userId: string,
  id: string,
  input: UseCaseInput,
  screenshot: ScreenshotChange = { action: 'keep' },
  oldPath: string | null = null,
): Promise<boolean> {
  const newPath =
    screenshot.action === 'replace' ? await uploadScreenshot(userId, screenshot.file) : null
  const values =
    screenshot.action === 'keep' ? input : { ...input, screenshot_path: newPath }
  let wasFound = false
  try {
    const { data, error } = await getSupabase()
      .from('use_cases')
      .update(values)
      .eq('id', id)
      .eq('user_id', userId)
      // Without the changed row, a missing use case would look like a success.
      .select('id')
      .maybeSingle()
    if (error) throw error
    wasFound = data !== null
  } finally {
    if (!wasFound) await removeScreenshot(newPath)
  }
  if (!wasFound) return false
  if (screenshot.action !== 'keep') await removeScreenshot(oldPath)
  return true
}

/** Also deletes its screenshot. Also succeeds when the use case is already gone. */
export async function deleteUseCase(userId: string, id: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from('use_cases')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('screenshot_path')
    .maybeSingle()
  if (error) throw error
  await removeScreenshot(data?.screenshot_path)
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

/**
 * The longest manager comment. Only the review form enforces it, because only
 * managers can write comments. The database accepts any length.
 */
export const MAX_COMMENT_LENGTH = 500

/** A use case as managers review it. */
export interface ReviewItem {
  id: string
  author_name: string | null
  title: string
  problem: string
  ai_tool: AiTool
  department_id: string
  hours_saved_per_week: number
  status: Status
  manager_comment: string | null
  screenshot_path: string | null
}

/** What a manager saves on a use case. */
export interface Review {
  status: Status
  manager_comment: string | null
}

interface ReviewRow extends Omit<ReviewItem, 'author_name'> {
  author: { full_name: string | null } | null
}

/**
 * Every use case, newest first, with the departments for the filter and names.
 * Not filtered by user on purpose: managers review everyone's use cases, and
 * the database returns only their own to anyone else.
 */
export async function loadReviewData(): Promise<{
  useCases: ReviewItem[]
  departments: Department[]
}> {
  const [useCases, departments] = await Promise.all([
    getSupabase()
      .from('use_cases')
      .select(
        'id, title, problem, ai_tool, department_id, hours_saved_per_week, status, manager_comment, screenshot_path, author:profiles(full_name)',
      )
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) throw error
        // Without generated database types, supabase-js types every embed as a
        // list. A use case has one author, so the database returns one object.
        return (data as unknown as ReviewRow[]).map(({ author, ...useCase }) => ({
          ...useCase,
          author_name: author?.full_name ?? null,
        }))
      }),
    loadDepartments(),
  ])
  return { useCases, departments }
}

/**
 * Sends only status and comment. Returns false when no row changed: the use
 * case is gone, or the user is no longer a manager.
 */
export async function saveReview(id: string, review: Review): Promise<boolean> {
  const { data, error } = await getSupabase()
    .from('use_cases')
    .update(review)
    .eq('id', id)
    // Without the changed row, a missing use case would look like a success.
    .select('id')
    .maybeSingle()
  if (error) throw error
  return data !== null
}

/** The comment to save, without spaces around it, and null when it is empty. */
export function checkComment(text: string): { value: string | null } | { error: string } {
  const value = text.trim()
  if (value.length > MAX_COMMENT_LENGTH) {
    return { error: `Shorten the comment to ${MAX_COMMENT_LENGTH} characters or fewer.` }
  }
  return { value: value || null }
}
