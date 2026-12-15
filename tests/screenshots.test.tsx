import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_SCREENSHOT_BYTES, SCREENSHOT_BUCKET } from '../src/lib/screenshots'
import { findHeading, renderAt } from './helpers/app'
import {
  files,
  names,
  requests,
  resetSupabase,
  storeSession,
  tables,
  type Row,
} from './helpers/supabase'

vi.mock('../src/lib/supabase', () => import('./helpers/supabase'))

const SALES = '00000000-0000-4000-8000-00000000000a'

let user: string

beforeEach(() => {
  resetSupabase()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  user = storeSession('employee')
  tables.departments = [{ id: SALES, name: 'Sales' }]
  return () => vi.restoreAllMocks()
})

const image = (name = 'shot.png', type = 'image/png') => new File(['pixels'], name, { type })
const stored = (path: string) => `${SCREENSHOT_BUCKET}/${path}`
const storedPaths = () => [...files.keys()]

/** A use case with a screenshot that is already in Storage. */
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
    screenshot_path: null,
    created_at: '2026-01-01T00:00:00Z',
    ...values,
  })
  return id
}
const addScreenshot = (path: string) => files.set(stored(path), image())

const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label)
const screenshotField = () => field('Screenshot (optional)')

async function fillForm() {
  await userEvent.type(field('Title'), 'Weekly report')
  await userEvent.type(field('Problem it solves'), 'Slow')
  await userEvent.selectOptions(field('AI tool'), 'Claude')
  await userEvent.selectOptions(field('Department'), 'Sales')
  await userEvent.type(field('Hours saved per week'), '2')
}

const openNewForm = async () => {
  renderAt('/use-cases/new')
  await screen.findByRole('option', { name: 'Sales' })
}

// The link loads after the list, which can take longer when the whole suite runs.
const findPreview = (title: string) =>
  screen.findByRole('img', { name: `Screenshot of ${title}` }, { timeout: 3000 })

describe('adding', () => {
  it('uploads the screenshot into the user folder and saves its path', async () => {
    await openNewForm()
    await fillForm()
    await userEvent.upload(screenshotField(), image())
    await userEvent.click(screen.getByRole('button', { name: 'Add use case' }))

    await findHeading('My use cases')
    const [path] = tables.use_cases.map((row) => String(row.screenshot_path))
    expect(path).toMatch(new RegExp(`^${user}/[0-9a-f-]{36}\\.png$`))
    expect(storedPaths()).toEqual([stored(path)])

    const preview = await findPreview('Weekly report')
    expect(preview).toHaveAttribute('src', `https://storage.test/${stored(path)}?token=1`)
    expect(preview.closest('a')).toHaveAttribute('target', '_blank')
  })

  it('saves without a screenshot', async () => {
    await openNewForm()
    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: 'Add use case' }))

    await findHeading('My use cases')
    expect(tables.use_cases[0].screenshot_path).toBeNull()
    expect(requests.storage).not.toHaveBeenCalled()
  })

  it.each([
    ['a file that is not an image', image('notes.txt', 'text/plain'), 'Choose a PNG, JPG, WebP or GIF image.'],
    [
      'an image over 5 MB',
      Object.defineProperty(image(), 'size', { value: MAX_SCREENSHOT_BYTES + 1 }),
      'Choose an image of 5 MB or less.',
    ],
  ])('rejects %s without uploading anything', async (_, file, message) => {
    await openNewForm()
    await fillForm()
    await userEvent.setup({ applyAccept: false }).upload(screenshotField(), file)
    expect(screen.getByText(message)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Add use case' }))
    expect(screenshotField()).toHaveFocus()
    expect(screenshotField()).toHaveAttribute('aria-invalid', 'true')
    expect(requests.storage).not.toHaveBeenCalled()
    expect(tables.use_cases).toEqual([])
  })

  it('deletes the uploaded screenshot again when the use case cannot be saved', async () => {
    requests.data.mockImplementation(async (request) =>
      request.action === 'insert'
        ? { data: null, error: new Error('raw text') }
        : { data: tables.departments, error: null },
    )
    await openNewForm()
    await fillForm()
    await userEvent.upload(screenshotField(), image())
    await userEvent.click(screen.getByRole('button', { name: 'Add use case' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('could not be saved')
    expect(storedPaths()).toEqual([])
  })

  it('shows an error and saves nothing when the upload fails', async () => {
    requests.storage.mockResolvedValue({ data: null, error: new Error('raw text') })
    await openNewForm()
    await fillForm()
    await userEvent.upload(screenshotField(), image())
    await userEvent.click(screen.getByRole('button', { name: 'Add use case' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('could not be saved')
    expect(tables.use_cases).toEqual([])
  })
})

describe('editing', () => {
  const openEditForm = async (id: string) => {
    renderAt(`/use-cases/${id}/edit`)
    await screen.findByRole('option', { name: 'Sales' })
  }

  it('shows the current screenshot and replaces it, deleting the old file', async () => {
    const old = `${user}/old.png`
    addScreenshot(old)
    const id = addCase('Report', { screenshot_path: old })
    await openEditForm(id)
    expect(await findPreview('Report')).toBeInTheDocument()

    await userEvent.upload(screenshotField(), image('new.webp', 'image/webp'))
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await findHeading('My use cases')
    const path = String(tables.use_cases[0].screenshot_path)
    expect(path).toMatch(new RegExp(`^${user}/.+\\.webp$`))
    expect(storedPaths()).toEqual([stored(path)])
  })

  it('removes the screenshot, and keeps it when the user changes their mind', async () => {
    const old = `${user}/old.png`
    addScreenshot(old)
    const id = addCase('Report', { screenshot_path: old })
    await openEditForm(id)
    await findPreview('Report')

    await userEvent.click(screen.getByRole('button', { name: 'Remove screenshot' }))
    expect(screen.getByText('The screenshot will be removed when you save.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Keep screenshot' }))
    expect(await findPreview('Report')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remove screenshot' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await findHeading('My use cases')
    expect(tables.use_cases[0].screenshot_path).toBeNull()
    expect(storedPaths()).toEqual([])
  })

  it('keeps the screenshot when only the text changes', async () => {
    const old = `${user}/old.png`
    addScreenshot(old)
    const id = addCase('Report', { screenshot_path: old })
    await openEditForm(id)
    await userEvent.type(field('Title'), ' v2')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await findHeading('My use cases')
    expect(tables.use_cases[0]).toMatchObject({ title: 'Report v2', screenshot_path: old })
    expect(storedPaths()).toEqual([stored(old)])
  })
})

describe('deleting', () => {
  it('deletes the screenshot together with the use case', async () => {
    const path = `${user}/shot.png`
    addScreenshot(path)
    addCase('Report', { screenshot_path: path })
    renderAt('/use-cases')
    await findPreview('Report')

    await userEvent.click(screen.getByRole('button', { name: 'Delete Report' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete permanently' }))

    expect(await screen.findByText('Use case deleted.')).toBeInTheDocument()
    expect(storedPaths()).toEqual([])
  })
})

describe('previews', () => {
  it('show a message with a retry when the link cannot be loaded', async () => {
    addCase('Report', { screenshot_path: `${user}/missing.png` })
    renderAt('/use-cases')

    expect(await screen.findByText('The screenshot could not be loaded.')).toBeInTheDocument()
    addScreenshot(`${user}/missing.png`)
    await userEvent.click(screen.getByRole('button', { name: /Try again/ }))
    expect(await findPreview('Report')).toBeInTheDocument()
  })

  it('appear on Manager review for managers', async () => {
    storeSession('manager')
    names.set('ana', 'Ana Author')
    const path = 'ana/shot.png'
    addScreenshot(path)
    addCase('Report', { user_id: 'ana', screenshot_path: path })
    addCase('Without image', { user_id: 'ana' })
    renderAt('/review')

    const item = (await findPreview('Report')).closest('li') as HTMLElement
    expect(within(item).getByRole('heading', { name: 'Report' })).toBeInTheDocument()
    expect(screen.getAllByRole('img')).toHaveLength(1)
  })
})
