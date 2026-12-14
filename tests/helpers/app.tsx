import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '../../src/App'

export function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

/** Waits for the page with this heading. */
export const findHeading = (name: string) => screen.findByRole('heading', { level: 1, name })

export const nav = () => within(screen.getByRole('navigation', { name: 'Main' }))

/** The text of every link and button in the navigation, in order. */
export const navItems = () =>
  nav()
    .queryAllByRole('listitem')
    .map((item) => item.textContent)
