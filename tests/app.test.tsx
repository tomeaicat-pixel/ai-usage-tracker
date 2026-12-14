import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from '../src/App'

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const heading = (name: string) => screen.getByRole('heading', { level: 1, name })
const nav = () => within(screen.getByRole('navigation', { name: 'Main' }))
const currentLinks = () =>
  nav()
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent)

const PAGES = [
  ['/login', 'Login'],
  ['/signup', 'Sign-up'],
  ['/use-cases', 'My use cases'],
  ['/review', 'Manager review'],
  ['/dashboard', 'Dashboard'],
] as const

describe('pages', () => {
  it.each(PAGES)('%s shows "%s" in the shared layout', (path, title) => {
    renderAt(path)

    expect(heading(title)).toBeInTheDocument()
    expect(currentLinks()).toEqual([title])
    expect(screen.getByRole('banner')).toHaveTextContent('AI Use-Case Tracker')
    expect(screen.getByRole('link', { name: 'GitHub repository' })).toHaveAttribute(
      'href',
      'https://github.com/tomeaicat-pixel/ai-usage-tracker',
    )
  })

  it('leads from / to My use cases', () => {
    renderAt('/')
    expect(heading('My use cases')).toBeInTheDocument()
  })

  it('accepts a trailing slash, query string and hash', () => {
    renderAt('/review/?a=1#top')
    expect(heading('Manager review')).toBeInTheDocument()
    expect(currentLinks()).toEqual(['Manager review'])
  })

  it('still renders when the Supabase variables are empty', () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')
    renderAt('/use-cases')
    expect(heading('My use cases')).toBeInTheDocument()
    vi.unstubAllEnvs()
  })
})

describe('not-found page', () => {
  it.each(['/unknown', '/use-cases/unknown/path'])('%s links back home', async (path) => {
    renderAt(path)
    expect(heading('Page not found')).toBeInTheDocument()
    expect(currentLinks()).toEqual([])

    await userEvent.click(screen.getByRole('link', { name: 'Go to the home page' }))
    expect(heading('My use cases')).toBeInTheDocument()
  })
})

describe('navigation', () => {
  it.each(PAGES)('opens %s and marks "%s" as current', async (_path, title) => {
    renderAt('/unknown')
    await userEvent.click(nav().getByRole('link', { name: title }))

    expect(heading(title)).toBeInTheDocument()
    expect(currentLinks()).toEqual([title])
  })
})
