import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findHeading, nav, renderAt } from './helpers/app'
import { resetSupabase, storeSession } from './helpers/supabase'

vi.mock('../src/lib/supabase', () => import('./helpers/supabase'))

beforeEach(resetSupabase)

const currentLinks = () =>
  nav()
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent)

const PAGES = [
  ['/login', 'Login', null],
  ['/signup', 'Sign-up', null],
  ['/use-cases', 'My use cases', 'manager'],
  ['/review', 'Manager review', 'manager'],
  ['/dashboard', 'Dashboard', 'manager'],
] as const

describe('pages', () => {
  it.each(PAGES)('%s shows "%s" in the shared layout', async (path, title, role) => {
    if (role) storeSession(role)
    renderAt(path)

    expect(await findHeading(title)).toBeInTheDocument()
    expect(currentLinks()).toEqual([title])
    expect(screen.getByRole('banner')).toHaveTextContent('AI Use-Case Tracker')
    expect(screen.getByRole('link', { name: 'GitHub repository' })).toHaveAttribute(
      'href',
      'https://github.com/tomeaicat-pixel/ai-usage-tracker',
    )
  })

  it('accepts a trailing slash, query string and hash', async () => {
    storeSession('manager')
    renderAt('/review/?a=1#top')
    expect(await findHeading('Manager review')).toBeInTheDocument()
    expect(currentLinks()).toEqual(['Manager review'])
  })
})

describe('not-found page', () => {
  it.each(['/unknown', '/use-cases/unknown/path'])('%s links back home', async (path) => {
    storeSession('employee')
    renderAt(path)
    await nav().findByRole('link', { name: 'My use cases' })
    expect(await findHeading('Page not found')).toBeInTheDocument()
    expect(currentLinks()).toEqual([])

    await userEvent.click(screen.getByRole('link', { name: 'Go to the home page' }))
    expect(await findHeading('My use cases')).toBeInTheDocument()
  })
})

describe('navigation', () => {
  it.each(PAGES)('opens %s and marks "%s" as current', async (_path, title, role) => {
    if (role) storeSession(role)
    renderAt('/unknown')
    await userEvent.click(await nav().findByRole('link', { name: title }))

    expect(await findHeading(title)).toBeInTheDocument()
    expect(currentLinks()).toEqual([title])
  })
})
