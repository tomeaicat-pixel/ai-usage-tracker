import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { formatHours, loadDashboardData, PAGE_SIZE } from '../src/lib/dashboard'
import { findHeading, renderAt } from './helpers/app'
import { limits, requests, resetSupabase, storeSession, tables, type Row } from './helpers/supabase'

vi.mock('../src/lib/supabase', () => import('./helpers/supabase'))

const SALES = '00000000-0000-4000-8000-00000000000a'
const IT = '00000000-0000-4000-8000-00000000000b'
const FAILURE = { data: null, error: new Error('raw text') }

beforeEach(() => {
  resetSupabase()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  storeSession('manager')
  tables.departments = [
    { id: SALES, name: 'Sales' },
    { id: IT, name: 'IT' },
  ]
  return () => vi.restoreAllMocks()
})

const addCase = (values: Row = {}) => {
  tables.use_cases.push({
    id: crypto.randomUUID(),
    user_id: 'ana',
    title: 'A use case',
    problem: 'Slow reports',
    ai_tool: 'Claude',
    department_id: SALES,
    hours_saved_per_week: 2,
    status: 'Idea',
    manager_comment: null,
    created_at: '2026-01-01T00:00:00Z',
    ...values,
  })
}

/** Waits for the card with this title. */
const findCard = (title: string) => screen.findByRole('region', { name: title })

/** The rows of the table in a card, each as its cells' text. */
const rowsOf = (card: HTMLElement) =>
  within(card)
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.children].map((cell) => cell.textContent))

const useCaseRequests = () =>
  requests.data.mock.calls.map(([request]) => request).filter((item) => item.table === 'use_cases')

describe('loading', () => {
  it('shows a loading state, then the numbers', async () => {
    addCase()
    let finish = () => {}
    const loadPage = requests.data.getMockImplementation()!
    requests.data.mockImplementationOnce(
      (request) =>
        new Promise((resolve) => {
          finish = () => resolve(loadPage(request))
        }),
    )
    renderAt('/dashboard')
    await findHeading('Dashboard')
    expect(screen.getByText('Loading…')).toBeInTheDocument()

    finish()
    expect(await findCard('Hours saved per week')).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByText(/no use cases yet/)).not.toBeInTheDocument()
  })

  it('shows the empty state when there are no use cases', async () => {
    renderAt('/dashboard')
    expect(await screen.findByText(/no use cases yet/)).toBeInTheDocument()
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('shows an error without technical details, and can try again', async () => {
    addCase()
    requests.data.mockResolvedValueOnce(FAILURE)
    renderAt('/dashboard')

    expect(await screen.findByRole('alert')).toHaveTextContent('The dashboard could not be loaded.')
    expect(screen.queryByText(/raw text/)).not.toBeInTheDocument()
    expect(screen.queryByText(/no use cases yet/)).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await findCard('Hours saved per week')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('asks only for the columns the numbers need, for every user', async () => {
    addCase()
    await loadDashboardData()
    const [request] = useCaseRequests()
    expect(request.columns).toBe('status, ai_tool, department_id, hours_saved_per_week')
    expect(request.filters).toEqual({})
  })

  it('is not shown to employees, and loads no use cases for them', async () => {
    resetSupabase()
    storeSession('employee')
    renderAt('/dashboard')
    expect(await findHeading('My use cases')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument()
    expect(
      useCaseRequests().some((item) => item.columns?.includes('department_id, hours_saved')),
    ).toBe(false)
  })
})

describe('pages of results', () => {
  it('loads pages until one comes back empty', async () => {
    for (let index = 0; index <= PAGE_SIZE; index += 1) addCase()
    const { useCases } = await loadDashboardData()

    expect(useCases).toHaveLength(PAGE_SIZE + 1)
    expect(useCaseRequests().map((item) => item.range)).toEqual([
      { from: 0, to: PAGE_SIZE - 1 },
      { from: PAGE_SIZE, to: 2 * PAGE_SIZE - 1 },
      { from: PAGE_SIZE + 1, to: 2 * PAGE_SIZE },
    ])
  })

  it('counts every use case when the server returns fewer rows than asked for', async () => {
    limits.maxRows = 2
    for (let index = 0; index < 5; index += 1) addCase()
    const { useCases } = await loadDashboardData()

    expect(useCases).toHaveLength(5)
    expect(useCaseRequests().map((item) => item.range?.from)).toEqual([0, 2, 4, 5])
  })

  it('shows the error state when a later page fails', async () => {
    limits.maxRows = 1
    addCase()
    addCase()
    const loadPage = requests.data.getMockImplementation()!
    requests.data.mockImplementation(async (request) =>
      (request.range?.from ?? 0) > 0 ? FAILURE : loadPage(request),
    )
    renderAt('/dashboard')
    expect(await screen.findByRole('alert')).toHaveTextContent('The dashboard could not be loaded.')
  })
})

describe('formatHours', () => {
  it.each([
    [1.25, '1.25'],
    [3, '3'],
    [0.1 + 0.2, '0.3'],
    [2.5, '2.5'],
    [1.256, '1.26'],
    [1234.5, '1,234.5'],
    [0, '0'],
  ])('shows %s as %s', (hours, text) => {
    expect(formatHours(hours)).toBe(text)
  })
})

describe('hours saved per week', () => {
  const TITLE = 'Hours saved per week'

  it('adds up only the hours of use cases In use', async () => {
    addCase({ status: 'In use', hours_saved_per_week: 1.5 })
    addCase({ status: 'In use', hours_saved_per_week: 2, department_id: IT, ai_tool: 'Gemini' })
    addCase({ status: 'Idea', hours_saved_per_week: 10 })
    addCase({ status: 'Testing', hours_saved_per_week: 20 })
    addCase({ status: 'Rejected', hours_saved_per_week: 40 })
    renderAt('/dashboard')

    const card = await findCard(TITLE)
    expect(card).toHaveAccessibleDescription(
      'Sum of hours saved per week of all use cases with status In use.',
    )
    expect(card).toHaveTextContent('3.5')
    expect(card).not.toHaveTextContent('No use cases are in use yet.')
  })

  it('adds decimal hours without floating point noise', async () => {
    addCase({ status: 'In use', hours_saved_per_week: 0.1 })
    addCase({ status: 'In use', hours_saved_per_week: 0.2 })
    renderAt('/dashboard')
    expect(await findCard(TITLE)).toHaveTextContent(/^Hours saved per week.*In use\.0\.3$/)
  })

  it('shows 0 with a note when no use case is In use', async () => {
    addCase({ status: 'Testing', hours_saved_per_week: 5 })
    renderAt('/dashboard')
    const card = await findCard(TITLE)
    expect(card).toHaveTextContent('0No use cases are in use yet.')
  })

  it('shows the latest numbers when the page is opened again', async () => {
    addCase({ status: 'Testing', hours_saved_per_week: 4 })
    renderAt('/dashboard')
    expect(await findCard(TITLE)).toHaveTextContent('In use.0')
    cleanup()

    tables.use_cases[0].status = 'In use'
    renderAt('/dashboard')
    expect(await findCard(TITLE)).toHaveTextContent('In use.4')
  })
})

describe('use cases by status', () => {
  it('counts use cases of every status, in the shared order, zeros included', async () => {
    addCase({ status: 'In use' })
    addCase({ status: 'Idea', department_id: IT })
    addCase({ status: 'Idea', ai_tool: 'Copilot' })
    addCase({ status: 'Rejected' })
    renderAt('/dashboard')

    const card = await findCard('Use cases by status')
    expect(card).toHaveAccessibleDescription('Number of use cases of all employees, by status.')
    expect(within(card).getByRole('table', { name: 'Use cases by status' })).toBeInTheDocument()
    expect(within(card).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Status',
      'Use cases',
    ])
    expect(rowsOf(card)).toEqual([
      ['Idea', '2'],
      ['Testing', '0'],
      ['In use', '1'],
      ['Rejected', '1'],
    ])
  })
})

describe('hours saved by department', () => {
  const TITLE = 'Hours saved by department'
  const FINANCE = '00000000-0000-4000-8000-00000000000c'

  it('adds up In use hours by the department on the use case, every department listed', async () => {
    tables.departments.push({ id: FINANCE, name: 'Finance' })
    addCase({ status: 'In use', department_id: IT, hours_saved_per_week: 0.1 })
    addCase({ status: 'In use', department_id: IT, hours_saved_per_week: 0.2, ai_tool: 'Other' })
    addCase({ status: 'In use', department_id: SALES, hours_saved_per_week: 4 })
    addCase({ status: 'Testing', department_id: FINANCE, hours_saved_per_week: 50 })
    addCase({ status: 'Rejected', department_id: IT, hours_saved_per_week: 50 })
    renderAt('/dashboard')

    const card = await findCard(TITLE)
    expect(card).toHaveAccessibleDescription(
      'Hours saved per week of use cases with status In use, by the department on the use case. Adds up to the total.',
    )
    expect(rowsOf(card)).toEqual([
      ['Sales', '4', '1'],
      ['IT', '0.3', '2'],
      ['Finance', '0', '0'],
    ])
    expect(await findCard('Hours saved per week')).toHaveTextContent('In use.4.3')
  })

  it('sorts departments with the same hours by name', async () => {
    tables.departments.push({ id: FINANCE, name: 'Finance' })
    // 0.1 + 0.2 is slightly more than 0.3, but shows as the same hours.
    addCase({ status: 'In use', department_id: SALES, hours_saved_per_week: 0.1 })
    addCase({ status: 'In use', department_id: SALES, hours_saved_per_week: 0.2 })
    addCase({ status: 'In use', department_id: IT, hours_saved_per_week: 0.3 })
    renderAt('/dashboard')

    expect(rowsOf(await findCard(TITLE)).map(([name]) => name)).toEqual([
      'IT',
      'Sales',
      'Finance',
    ])
  })

  it('shows a note when there are no departments', async () => {
    tables.departments = []
    addCase({ status: 'In use' })
    renderAt('/dashboard')

    const card = await findCard(TITLE)
    expect(card).toHaveTextContent('There are no departments yet.')
    expect(within(card).queryByRole('table')).not.toBeInTheDocument()
  })
})

describe('most used AI tools', () => {
  it('counts use cases of every status, every tool listed, ties in the shared order', async () => {
    addCase({ ai_tool: 'Gemini', status: 'Idea' })
    addCase({ ai_tool: 'Gemini', status: 'Rejected', department_id: IT })
    addCase({ ai_tool: 'Other', status: 'Testing' })
    addCase({ ai_tool: 'Copilot', status: 'In use' })
    renderAt('/dashboard')

    const card = await findCard('Most used AI tools')
    expect(card).toHaveAccessibleDescription(
      'Number of use cases per AI tool, counting every status, most used first.',
    )
    expect(rowsOf(card)).toEqual([
      ['Gemini', '2'],
      ['Copilot', '1'],
      ['Other', '1'],
      ['ChatGPT', '0'],
      ['Claude', '0'],
    ])
  })
})
