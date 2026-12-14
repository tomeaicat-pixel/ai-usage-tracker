import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findHeading, renderAt } from './helpers/app'
import { requests, resetSupabase, storeSession, tables, type Row } from './helpers/supabase'

vi.mock('../src/lib/supabase', () => import('./helpers/supabase'))

const SALES = '00000000-0000-4000-8000-00000000000a'
const IT = '00000000-0000-4000-8000-00000000000b'
const FAILURE = { data: null, error: new Error('raw text') }

let user: string

beforeEach(() => {
  resetSupabase()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  user = storeSession('employee')
  tables.departments = [
    { id: SALES, name: 'Sales' },
    { id: IT, name: 'IT' },
  ]
  return () => vi.restoreAllMocks()
})

const addCase = (title: string, values: Row = {}): string => {
  const id = crypto.randomUUID()
  tables.use_cases.push({
    id,
    user_id: user,
    title,
    problem: 'Slow',
    ai_tool: 'Claude',
    department_id: SALES,
    hours_saved_per_week: 2,
    status: 'Idea',
    manager_comment: null,
    created_at: '2026-01-01T00:00:00Z',
    ...values,
  })
  return id
}

const click = (name: string | RegExp, role = 'button') =>
  userEvent.click(screen.getByRole(role, { name }))
const titles = () => screen.queryAllByRole('heading', { level: 2 }).map((item) => item.textContent)
const findItem = async (title: string) => {
  const heading = await screen.findByRole('heading', { level: 2, name: title })
  return heading.closest('li') as HTMLElement
}
const sent = (action: string) =>
  requests.data.mock.calls.map(([request]) => request).filter((item) => item.action === action)

describe('list', () => {
  it.each(['employee', 'manager'] as const)(
    'shows a %s only their own use cases, newest first',
    async (role) => {
      user = storeSession(role)
      addCase('Older', { created_at: '2026-01-01T00:00:00Z' })
      addCase('Newest', { created_at: '2026-03-01T00:00:00Z' })
      addCase('Middle', { created_at: '2026-02-01T00:00:00Z' })
      addCase('Someone else', { user_id: 'other', created_at: '2026-04-01T00:00:00Z' })
      renderAt('/use-cases')

      await findItem('Newest')
      expect(titles()).toEqual(['Newest', 'Middle', 'Older'])
      expect(sent('select')[0].filters).toEqual({ user_id: user })
    },
  )

  it('shows the tool, hours, status and manager comment, and nothing to change them', async () => {
    addCase('Reviewed', {
      ai_tool: 'Gemini',
      hours_saved_per_week: 1.5,
      status: 'In use',
      manager_comment: '<b>Great</b>',
    })
    addCase('New')
    renderAt('/use-cases')

    const reviewed = await findItem('Reviewed')
    expect(reviewed).toHaveTextContent('Status: In use')
    expect(reviewed).toHaveTextContent('AI tool:Gemini')
    expect(reviewed).toHaveTextContent('Hours saved per week:1.5')
    expect(reviewed).toHaveTextContent('Manager comment:<b>Great</b>')
    expect(await findItem('New')).not.toHaveTextContent('Manager comment')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('shows a loading state first, then the empty state', async () => {
    let finish = () => {}
    requests.data.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = () => resolve({ data: [], error: null })
      }),
    )
    renderAt('/use-cases')
    await findHeading('My use cases')
    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(screen.queryByText(/no use cases yet/)).not.toBeInTheDocument()

    finish()
    expect(await screen.findByText(/no use cases yet/)).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
  })

  it('shows an error instead of the empty state, and can try again', async () => {
    addCase('Saved')
    requests.data.mockResolvedValueOnce(FAILURE)
    renderAt('/use-cases')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Your use cases could not be loaded.')
    expect(alert).not.toHaveTextContent('raw text')
    expect(screen.queryByText(/no use cases yet/)).not.toBeInTheDocument()

    await click('Try again')
    expect(await findItem('Saved')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('deleting', () => {
  it('needs a confirmation that names the use case, and cancelling keeps it', async () => {
    addCase('Reports')
    renderAt('/use-cases')
    await findItem('Reports')
    await click('Delete Reports')

    const question = screen.getByRole('group', { name: /Delete “Reports”\? This cannot be undone/ })
    expect(within(question).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await click('Cancel')
    expect(screen.getByRole('button', { name: 'Delete Reports' })).toHaveFocus()
    expect(titles()).toEqual(['Reports'])
    expect(sent('delete')).toEqual([])
  })

  it('removes only the confirmed use case and announces it', async () => {
    const id = addCase('Reports')
    addCase('Emails')
    renderAt('/use-cases')
    await findItem('Reports')
    await click('Delete Reports')
    await click('Delete permanently')

    await waitFor(() => expect(titles()).toEqual(['Emails']))
    expect(screen.getByText('Use case deleted.')).toHaveRole('status')
    expect(await findHeading('My use cases')).toHaveFocus()
    expect(sent('delete')).toMatchObject([{ filters: { id, user_id: user } }])
    expect(tables.use_cases.map((row) => row.title)).toEqual(['Emails'])
  })

  it('keeps the use case when it fails, and can try again', async () => {
    addCase('Reports')
    renderAt('/use-cases')
    await findItem('Reports')
    await click('Delete Reports')
    requests.data.mockResolvedValueOnce(FAILURE)
    await click('Delete permanently')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The use case could not be deleted.')
    expect(alert).not.toHaveTextContent('raw text')
    expect(titles()).toEqual(['Reports'])

    await click('Delete permanently')
    expect(await screen.findByText(/no use cases yet/)).toBeInTheDocument()
  })

  it('sends one request when clicked again while running', async () => {
    addCase('Reports')
    renderAt('/use-cases')
    await findItem('Reports')
    await click('Delete Reports')
    requests.data.mockReturnValueOnce(new Promise(() => {}))
    await click('Delete permanently')
    await click('Deleting…')
    expect(sent('delete')).toHaveLength(1)
  })
})
