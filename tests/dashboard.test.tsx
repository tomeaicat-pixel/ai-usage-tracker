import { screen, waitFor } from '@testing-library/react'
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
    await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument())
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
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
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
