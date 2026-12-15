import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findHeading, renderAt } from './helpers/app'
import { names, requests, resetSupabase, storeSession, tables, type Row } from './helpers/supabase'

vi.mock('../src/lib/supabase', () => import('./helpers/supabase'))

const SALES = '00000000-0000-4000-8000-00000000000a'
const IT = '00000000-0000-4000-8000-00000000000b'
const FAILURE = { data: null, error: new Error('raw text') }

beforeEach(() => {
  resetSupabase()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  storeSession('manager')
  names.set('ana', 'Ana Author')
  names.set('ben', 'Ben Builder')
  tables.departments = [
    { id: SALES, name: 'Sales' },
    { id: IT, name: 'IT' },
  ]
  return () => vi.restoreAllMocks()
})

let day = 0
const addCase = (title: string, values: Row = {}): string => {
  const id = crypto.randomUUID()
  day += 1
  tables.use_cases.push({
    id,
    user_id: 'ana',
    title,
    problem: 'Slow reports',
    ai_tool: 'Claude',
    department_id: SALES,
    hours_saved_per_week: 2,
    status: 'Idea',
    manager_comment: null,
    created_at: `2026-01-${String(day).padStart(2, '0')}T00:00:00Z`,
    ...values,
  })
  return id
}

const row = (id: string) => tables.use_cases.find((item) => item.id === id) as Row
const titles = () => screen.queryAllByRole('heading', { level: 2 }).map((item) => item.textContent)
const findItem = async (title: string) => {
  const heading = await screen.findByRole('heading', { level: 2, name: title })
  return heading.closest('li') as HTMLElement
}
const sent = (action: string) =>
  requests.data.mock.calls.map(([request]) => request).filter((item) => item.action === action)

const statusOf = (title: string) => screen.getByRole('combobox', { name: `Status for ${title}` })
const commentOf = (title: string) =>
  screen.getByRole('textbox', { name: `Comment for ${title} (optional)` })
const save = (title: string) =>
  userEvent.click(screen.getByRole('button', { name: `Save review for ${title}` }))
const filter = (name: 'status' | 'department', option: string) =>
  userEvent.selectOptions(screen.getByRole('combobox', { name: `Filter by ${name}` }), option)
const typeComment = async (title: string, text: string) => {
  await userEvent.clear(commentOf(title))
  await userEvent.click(commentOf(title))
  await userEvent.paste(text)
}

describe('list', () => {
  it('shows every use case newest first, with all fields', async () => {
    addCase('Older')
    addCase('Reports', {
      user_id: 'ben',
      problem: 'Monthly <b>reports</b>',
      ai_tool: 'Gemini',
      department_id: IT,
      hours_saved_per_week: 1.5,
      status: 'In use',
      manager_comment: 'Great',
    })
    addCase('Nameless', { user_id: 'nobody' })
    renderAt('/review')

    const reports = await findItem('Reports')
    expect(titles()).toEqual(['Nameless', 'Reports', 'Older'])
    expect(sent('select').find((item) => item.table === 'use_cases')?.filters).toEqual({})
    expect(reports).toHaveTextContent('Author:Ben Builder')
    expect(reports).toHaveTextContent('Problem:Monthly <b>reports</b>')
    expect(reports).toHaveTextContent('AI tool:Gemini')
    expect(reports).toHaveTextContent('Department:IT')
    expect(reports).toHaveTextContent('Hours saved per week:1.5')
    expect(reports).toHaveTextContent('Status: In use')
    expect(reports).toHaveTextContent('Manager comment:Great')
    expect(await findItem('Nameless')).toHaveTextContent('Author:No name')
    expect(screen.getByText('3 use cases')).toBeInTheDocument()
  })

  it('shows a loading state, then the empty state without filters', async () => {
    let finish = () => {}
    requests.data.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = () => resolve({ data: [], error: null })
      }),
    )
    renderAt('/review')
    await findHeading('Manager review')
    expect(screen.getByText('Loading…')).toBeInTheDocument()

    finish()
    expect(await screen.findByText(/no use cases yet/)).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('shows an error instead of the empty state, and can try again', async () => {
    addCase('Reports')
    requests.data.mockResolvedValueOnce(FAILURE)
    renderAt('/review')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The use cases could not be loaded.')
    expect(alert).not.toHaveTextContent('raw text')
    expect(screen.queryByText(/no use cases yet/)).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await findItem('Reports')).toBeInTheDocument()
  })

  it('is not shown to employees, who land on My use cases', async () => {
    resetSupabase()
    storeSession('employee')
    renderAt('/review')

    expect(await findHeading('My use cases')).toBeInTheDocument()
    const useCaseRequests = sent('select').filter((item) => item.table === 'use_cases')
    expect(useCaseRequests.every((item) => 'user_id' in item.filters)).toBe(true)
  })
})

describe('filters', () => {
  beforeEach(() => {
    addCase('Sales idea')
    addCase('Sales in use', { status: 'In use' })
    addCase('IT in use', { status: 'In use', department_id: IT })
  })

  it('filter by status, by department and by both, and clear', async () => {
    renderAt('/review')
    await findItem('Sales idea')
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()

    await filter('status', 'In use')
    expect(titles()).toEqual(['IT in use', 'Sales in use'])
    expect(screen.getByText('2 use cases')).toBeInTheDocument()

    await filter('department', 'Sales')
    expect(titles()).toEqual(['Sales in use'])
    expect(screen.getByText('1 use case')).toBeInTheDocument()

    await filter('status', 'All statuses')
    expect(titles()).toEqual(['Sales in use', 'Sales idea'])

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(titles()).toEqual(['IT in use', 'Sales in use', 'Sales idea'])
    expect(screen.getByRole('combobox', { name: 'Filter by status' })).toHaveValue('')
    expect(screen.getByRole('combobox', { name: 'Filter by department' })).toHaveValue('')
  })

  it('show a separate message when nothing matches, with a way to clear', async () => {
    renderAt('/review')
    await findItem('Sales idea')
    await filter('status', 'Rejected')

    expect(screen.getByText('No use cases match these filters.')).toBeInTheDocument()
    expect(screen.queryByText(/no use cases yet/)).not.toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0])
    expect(titles()).toHaveLength(3)
  })

  it('keep a saved use case visible until a filter changes', async () => {
    renderAt('/review')
    await findItem('Sales idea')
    await filter('status', 'Idea')
    await userEvent.selectOptions(statusOf('Sales idea'), 'Testing')
    await save('Sales idea')

    expect(await screen.findByText('Review saved.')).toBeInTheDocument()
    expect(titles()).toEqual(['Sales idea'])
    expect(await findItem('Sales idea')).toHaveTextContent('Status: Testing')

    await filter('department', 'Sales')
    expect(titles()).toEqual([])
  })

  it('keep unsaved changes while a filter hides the use case', async () => {
    renderAt('/review')
    await findItem('Sales idea')
    await userEvent.selectOptions(statusOf('Sales idea'), 'Rejected')
    await typeComment('Sales idea', 'Not now')

    await filter('department', 'IT')
    expect(titles()).toEqual(['IT in use'])
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))

    expect(statusOf('Sales idea')).toHaveValue('Rejected')
    expect(commentOf('Sales idea')).toHaveValue('Not now')
    expect(sent('update')).toEqual([])
  })
})

describe('saving', () => {
  it('sends only the status and comment of that use case, and confirms', async () => {
    const id = addCase('Reports')
    renderAt('/review')
    await findItem('Reports')
    expect(screen.getByRole('button', { name: 'Save review for Reports' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )

    await userEvent.selectOptions(statusOf('Reports'), 'In use')
    await typeComment('Reports', '  Well done  ')
    await save('Reports')

    expect(await screen.findByText('Review saved.')).toBeInTheDocument()
    expect(sent('update')).toEqual([
      expect.objectContaining({
        values: { status: 'In use', manager_comment: 'Well done' },
        filters: { id },
      }),
    ])
    expect(row(id)).toMatchObject({ status: 'In use', manager_comment: 'Well done', title: 'Reports' })
    expect(await findItem('Reports')).toHaveTextContent('Manager comment:Well done')
  })

  it.each(['', '   '])('saves the comment %j as no comment', async (text) => {
    const id = addCase('Reports', { manager_comment: 'Old' })
    renderAt('/review')
    await findItem('Reports')
    await userEvent.clear(commentOf('Reports'))
    if (text) await userEvent.type(commentOf('Reports'), text)
    await save('Reports')

    await screen.findByText('Review saved.')
    expect(row(id).manager_comment).toBeNull()
    expect(await findItem('Reports')).not.toHaveTextContent('Manager comment')
  })

  it('accepts a comment of 500 characters and refuses 501 without sending', async () => {
    const id = addCase('Reports')
    renderAt('/review')
    await findItem('Reports')

    await typeComment('Reports', 'a'.repeat(501))
    expect(screen.getByText('501 / 500 characters')).toBeInTheDocument()
    await save('Reports')
    expect(commentOf('Reports')).toHaveAccessibleDescription(
      expect.stringContaining('Shorten the comment to 500 characters or fewer.'),
    )
    expect(commentOf('Reports')).toHaveFocus()
    expect(sent('update')).toEqual([])

    await typeComment('Reports', `  ${'a'.repeat(500)}  `)
    await save('Reports')
    await screen.findByText('Review saved.')
    expect(row(id).manager_comment).toBe('a'.repeat(500))
  })

  it('keeps the input after a failed save, and can try again', async () => {
    const id = addCase('Reports')
    renderAt('/review')
    await findItem('Reports')
    await userEvent.selectOptions(statusOf('Reports'), 'Rejected')
    await typeComment('Reports', 'Too costly')
    requests.data.mockResolvedValueOnce(FAILURE)
    await save('Reports')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The review could not be saved.')
    expect(alert).not.toHaveTextContent('raw text')
    expect(statusOf('Reports')).toHaveValue('Rejected')
    expect(commentOf('Reports')).toHaveValue('Too costly')
    expect(row(id).status).toBe('Idea')

    await save('Reports')
    await screen.findByText('Review saved.')
    expect(row(id)).toMatchObject({ status: 'Rejected', manager_comment: 'Too costly' })
  })

  it('does not report success for a use case that no longer exists', async () => {
    const id = addCase('Reports')
    renderAt('/review')
    await findItem('Reports')
    tables.use_cases = tables.use_cases.filter((item) => item.id !== id)
    await userEvent.selectOptions(statusOf('Reports'), 'Testing')
    await save('Reports')

    expect(await screen.findByRole('alert')).toHaveTextContent('no longer exists')
    expect(screen.queryByText('Review saved.')).not.toBeInTheDocument()
  })

  it('keeps unsaved changes on other use cases', async () => {
    addCase('First')
    addCase('Second')
    renderAt('/review')
    await findItem('First')
    await typeComment('First', 'Draft')
    await userEvent.selectOptions(statusOf('Second'), 'Testing')
    await save('Second')

    await screen.findByText('Review saved.')
    expect(commentOf('First')).toHaveValue('Draft')
    expect(sent('update')).toHaveLength(1)
    expect(await findItem('First')).toHaveTextContent('Status: Idea')
  })
})
