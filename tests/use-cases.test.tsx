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

const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label)
const choose = (label: string, option: string) => userEvent.selectOptions(field(label), option)
const hours = 'Hours saved per week'

/** Waits until the form is open and the departments can be chosen. */
const openForm = async (path: string) => {
  renderAt(path)
  await screen.findByRole('option', { name: 'Sales' })
}

async function fillForm() {
  await userEvent.type(field('Title'), ' Weekly report ')
  await userEvent.type(field('Problem it solves'), 'Slow{Enter}Boring')
  await choose('AI tool', 'Copilot')
  await choose('Department', 'IT')
  await userEvent.type(field(hours), '1.5')
}

const INPUT = {
  title: 'Weekly report',
  problem: 'Slow\nBoring',
  ai_tool: 'Copilot',
  department_id: IT,
  hours_saved_per_week: 1.5,
}

describe('creating', () => {
  it('saves the fields with the user id, and no status or comment', async () => {
    addCase('Older')
    renderAt('/use-cases')
    await findHeading('My use cases')
    await click('Add use case', 'link')
    await screen.findByRole('option', { name: 'Sales' })
    await fillForm()
    await click('Add use case')

    expect(await findItem('Weekly report')).toHaveTextContent('Status: Idea')
    expect(titles()).toEqual(['Weekly report', 'Older'])
    expect(await screen.findByText('Use case added.')).toHaveRole('status')
    expect(sent('insert').map(({ values }) => values)).toEqual([{ ...INPUT, screenshot_path: null, user_id: user }])
  })

  it('preselects nothing, and sorts the departments by name', async () => {
    await openForm('/use-cases/new')
    expect(field('AI tool')).toHaveValue('')
    expect(field('Department')).toHaveValue('')
    const optionsOf = (label: string) =>
      within(field(label))
        .getAllByRole('option')
        .map((option) => option.textContent)
    expect(optionsOf('Department')).toEqual(['Choose a department', 'IT', 'Sales'])
    expect(optionsOf('AI tool').slice(1)).toEqual(['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other'])
  })

  it('requires every field and focuses the first invalid one', async () => {
    await openForm('/use-cases/new')
    await userEvent.type(field('Title'), '   ')
    await userEvent.type(field('Problem it solves'), ' {Enter} ')
    await click('Add use case')

    expect(field('Title')).toHaveFocus()
    expect(field('Title')).toHaveAccessibleDescription('Enter a title.')
    expect(field('Problem it solves')).toHaveAccessibleDescription(/Describe the problem/)
    expect(field('AI tool')).toHaveAccessibleDescription('Choose an AI tool.')
    expect(field('Department')).toHaveAccessibleDescription('Choose a department.')
    expect(field(hours)).toHaveAccessibleDescription(/as a number/)
    expect(sent('insert')).toEqual([])
  })

  it.each([
    ['-1', /0 or more/],
    ['abc', /as a number/],
    ['1e999', /as a number/],
  ])('rejects %s hours', async (value, message) => {
    await openForm('/use-cases/new')
    await fillForm()
    await userEvent.clear(field(hours))
    await userEvent.type(field(hours), value)
    await click('Add use case')
    expect(field(hours)).toBeInvalid()
    expect(field(hours)).toHaveAccessibleDescription(message)
    expect(sent('insert')).toEqual([])
  })

  it.each([0, 0.25, 500])('accepts %d hours', async (value) => {
    await openForm('/use-cases/new')
    await fillForm()
    await userEvent.clear(field(hours))
    await userEvent.type(field(hours), String(value))
    await click('Add use case')
    await findItem('Weekly report')
    expect(tables.use_cases[0].hours_saved_per_week).toBe(value)
  })

  it('keeps the input when saving fails, and can try again', async () => {
    await openForm('/use-cases/new')
    await fillForm()
    requests.data.mockResolvedValueOnce(FAILURE)
    await click('Add use case')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The use case could not be saved.')
    expect(alert).not.toHaveTextContent('raw text')
    expect(field('Title')).toHaveValue(' Weekly report ')
    expect(field('Problem it solves')).toHaveValue('Slow\nBoring')
    expect(field('Department')).toHaveValue(IT)

    await click('Add use case')
    expect(await findItem('Weekly report')).toBeInTheDocument()
  })

  it('asks for another department when the chosen one was removed', async () => {
    await openForm('/use-cases/new')
    await fillForm()
    tables.departments = [{ id: SALES, name: 'Sales' }]
    requests.data.mockResolvedValueOnce({ data: null, error: { code: '23503' } })
    await click('Add use case')

    await waitFor(() =>
      expect(field('Department')).toHaveAccessibleDescription(/no longer exists/),
    )
    await screen.findByRole('option', { name: 'Sales' })
    expect(screen.queryByRole('option', { name: 'IT' })).not.toBeInTheDocument()
    expect(field('Department')).toHaveValue('')
    expect(field('Title')).toHaveValue(' Weekly report ')

    await choose('Department', 'Sales')
    await click('Add use case')
    expect(await findItem('Weekly report')).toBeInTheDocument()
  })

  it('sends one request when submitted again while running', async () => {
    await openForm('/use-cases/new')
    await fillForm()
    requests.data.mockReturnValueOnce(new Promise(() => {}))
    await click('Add use case')
    await click('Saving…')
    await userEvent.type(field('Title'), '{Enter}')
    expect(sent('insert')).toHaveLength(1)
  })

  it('stays on the page the user opened while saving', async () => {
    await openForm('/use-cases/new')
    await fillForm()
    let finish = () => {}
    requests.data.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = () => resolve({ data: null, error: null })
      }),
    )
    await click('Add use case')
    await click('Cancel', 'link')
    await screen.findByText(/no use cases yet/)
    finish()
    await new Promise((resolve) => setTimeout(resolve))
    expect(screen.queryByText('Use case added.')).not.toBeInTheDocument()
  })

  it('cannot be submitted until the departments have loaded', async () => {
    requests.data.mockResolvedValueOnce(FAILURE)
    renderAt('/use-cases/new')
    expect(await screen.findByRole('alert')).toHaveTextContent(/departments could not be loaded/)
    await userEvent.type(field('Title'), 'Kept')
    await click('Add use case')
    expect(field('Title')).toBeValid()
    expect(screen.getByRole('button', { name: 'Add use case' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )

    await click('Try again')
    expect(await screen.findByRole('option', { name: 'Sales' })).toBeInTheDocument()
    expect(field('Title')).toHaveValue('Kept')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says when there are no departments', async () => {
    tables.departments = []
    renderAt('/use-cases/new')
    expect(await screen.findByRole('alert')).toHaveTextContent(/There are no departments yet/)
  })
})

describe('editing', () => {
  const REVIEW = { status: 'In use', manager_comment: 'Great' }

  it('starts with the saved values and changes only the form fields', async () => {
    const id = addCase('Reports', REVIEW)
    renderAt('/use-cases')
    await findItem('Reports')
    await click('Edit Reports', 'link')
    await screen.findByRole('option', { name: 'Sales' })

    expect(field('Title')).toHaveValue('Reports')
    expect(field('Problem it solves')).toHaveValue('Slow')
    expect(field('AI tool')).toHaveValue('Claude')
    expect(field('Department')).toHaveValue(SALES)
    expect(field(hours)).toHaveValue(2)

    for (const label of ['Title', 'Problem it solves', hours]) await userEvent.clear(field(label))
    await fillForm()
    await click('Save changes')

    expect(await findItem('Weekly report')).toHaveTextContent('Great')
    expect(await screen.findByText('Use case saved.')).toHaveRole('status')
    expect(sent('update')).toMatchObject([{ filters: { id, user_id: user } }])
    expect(sent('update')[0].values).toEqual(INPUT)
    expect(tables.use_cases).toMatchObject([{ ...INPUT, ...REVIEW }])
  })

  const expectNotFound = async () => {
    expect(await findHeading('Use case not found')).toBeInTheDocument()
    expect(screen.getByText('You have no use case at this address.')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    await click('Back to My use cases', 'link')
    expect(await findHeading('My use cases')).toBeInTheDocument()
  }

  it.each(['employee', 'manager'] as const)(
    'shows a %s no form for the use case of someone else',
    async (role) => {
      user = storeSession(role)
      const id = addCase('Secret', { user_id: 'other' })
      renderAt(`/use-cases/${id}/edit`)
      await findHeading('Use case not found')
      expect(sent('select')[0].filters).toEqual({ id, user_id: user })
      expect(screen.queryByText(/Secret/)).not.toBeInTheDocument()
      await expectNotFound()
    },
  )

  it.each(['00000000-0000-4000-8000-000000000000', '123'])(
    'shows the same message for the id %s',
    async (id) => {
      renderAt(`/use-cases/${id}/edit`)
      await expectNotFound()
    },
  )

  it('shows the same message when the use case was deleted in the meantime', async () => {
    const id = addCase('Reports')
    await openForm(`/use-cases/${id}/edit`)
    tables.use_cases = []
    await click('Save changes')
    await expectNotFound()
    expect(screen.queryByText('Use case saved.')).not.toBeInTheDocument()
  })

  it('shows an error, not the not found message, when loading fails', async () => {
    const id = addCase('Reports')
    requests.data.mockResolvedValueOnce(FAILURE)
    renderAt(`/use-cases/${id}/edit`)
    expect(await screen.findByRole('alert')).toHaveTextContent('The use case could not be loaded.')
    expect(await findHeading('Edit use case')).toBeInTheDocument()

    await click('Try again')
    expect(await screen.findByLabelText('Title')).toHaveValue('Reports')
  })
})
