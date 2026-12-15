import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_MANAGER } from '../src/lib/demo'
import { findHeading, nav, navItems, renderAt } from './helpers/app'
import {
  addAccount,
  removeSetup,
  requests,
  resetSupabase,
  roles,
  setSession,
  storeSession,
} from './helpers/supabase'

vi.mock('../src/lib/supabase', () => import('./helpers/supabase'))

beforeEach(() => {
  resetSupabase()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  return () => vi.restoreAllMocks()
})

const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label)
const submit = (name: string) => userEvent.click(screen.getByRole('button', { name }))

async function fillSignUp({ name = 'Emma', email = 'emma@example.com', password = '12345678' }) {
  renderAt('/signup')
  await findHeading('Sign-up')
  if (name) await userEvent.type(field('Full name'), name)
  if (email) await userEvent.type(field('Email'), email)
  if (password) await userEvent.type(field('Password'), password)
}

async function fillLogin(email: string, password: string) {
  renderAt('/login')
  await findHeading('Login')
  if (email) await userEvent.type(field('Email'), email)
  if (password) await userEvent.type(field('Password'), password)
}

const apiError = (code: string, status = 400) => new AuthApiError('raw text', status, code)

describe('sign-up', () => {
  it('sends name, email and password without a role, and opens My use cases', async () => {
    await fillSignUp({ name: ' Emma Stone ', email: ' emma@example.com ', password: ' 123456 ' })
    await submit('Sign up')

    expect(await findHeading('My use cases')).toBeInTheDocument()
    expect(requests.signUp.mock.calls).toEqual([
      [
        {
          email: 'emma@example.com',
          password: ' 123456 ',
          options: { data: { full_name: 'Emma Stone' } },
        },
      ],
    ])
  })

  it('shows the password rule before submitting and offers no role or department', async () => {
    renderAt('/signup')
    await findHeading('Sign-up')
    expect(field('Password')).toHaveAccessibleDescription('At least 8 characters.')
    expect(field('Password')).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getAllByLabelText(/./, { selector: 'input, select' })).toHaveLength(3)
  })

  it.each([
    ['Full name', { name: '   ' }, 'Enter your full name.'],
    ['Email', { email: '' }, 'Enter your email address.'],
    ['Email', { email: 'emma' }, 'Enter a valid email address, such as name@example.com.'],
    ['Password', { password: '' }, 'Enter a password.'],
    ['Password', { password: '1234567' }, 'The password is too short. Use at least 8 characters.'],
  ])('rejects an invalid %s (%j) without sending a request', async (label, values, message) => {
    await fillSignUp(values)
    await submit('Sign up')

    expect(field(label)).toBeInvalid()
    expect(field(label)).toHaveAccessibleDescription(expect.stringContaining(message))
    expect(field(label)).toHaveFocus()
    expect(requests.signUp).not.toHaveBeenCalled()
  })

  it('says that the email is in use, links to login and keeps the input', async () => {
    addAccount('emma@example.com', 'password')
    await fillSignUp({})
    await submit('Sign up')

    expect(await screen.findByRole('alert')).toHaveTextContent('This email is already in use.')
    expect(field('Full name')).toHaveValue('Emma')
    expect(field('Email')).toHaveValue('emma@example.com')
    await userEvent.click(screen.getByRole('link', { name: 'Log in instead' }))
    expect(await findHeading('Login')).toBeInTheDocument()
  })

  it.each([
    ['a weak password', apiError('weak_password', 422), /too weak\. Use at least 8 characters/],
    ['a lost connection', new AuthRetryableFetchError('raw text', 0), /could not be reached/],
    ['too many attempts', apiError('over_request_rate_limit', 429), /Too many attempts/],
    ['an unknown error', apiError('unexpected_failure', 500), /Something went wrong/],
  ])('explains %s and allows another try', async (_, error, message) => {
    requests.signUp.mockResolvedValueOnce({ data: { session: null }, error })
    await fillSignUp({})
    await submit('Sign up')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(message)
    expect(alert).not.toHaveTextContent('raw text')
    expect(field('Email')).toHaveValue('emma@example.com')

    await submit('Sign up')
    expect(await findHeading('My use cases')).toBeInTheDocument()
  })

  it('explains a sign-up that does not log in, when email confirmation is still on', async () => {
    requests.signUp.mockResolvedValueOnce({ data: { session: null }, error: null })
    await fillSignUp({})
    await submit('Sign up')
    expect(await screen.findByRole('alert')).toHaveTextContent(/must be confirmed/)
  })

  it('sends one request when submitted again while running', async () => {
    requests.signUp.mockReturnValueOnce(new Promise(() => {}))
    await fillSignUp({})
    await submit('Sign up')
    expect(screen.getByRole('button', { name: 'Signing up…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await submit('Signing up…')
    await userEvent.type(field('Email'), '{Enter}')
    expect(requests.signUp).toHaveBeenCalledTimes(1)
  })
})

describe('login', () => {
  it('opens My use cases, and logging out opens the login page', async () => {
    addAccount('emma@example.com', 'password')
    await fillLogin(' emma@example.com', 'password')
    await submit('Log in')
    expect(await findHeading('My use cases')).toBeInTheDocument()

    await userEvent.click(nav().getByRole('button', { name: 'Log out' }))
    expect(await findHeading('Login')).toBeInTheDocument()
    expect(requests.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('shows the demo manager account, which logs in like any other', async () => {
    renderAt('/login')
    const note = within(await screen.findByRole('complementary', { name: 'Demo manager account' }))
    expect(note.getByText(DEMO_MANAGER.email)).toBeInTheDocument()
    expect(note.getByText(DEMO_MANAGER.password)).toBeInTheDocument()
    cleanup()

    addAccount(DEMO_MANAGER.email, DEMO_MANAGER.password)
    await fillLogin(DEMO_MANAGER.email, DEMO_MANAGER.password)
    await submit('Log in')
    expect(await findHeading('My use cases')).toBeInTheDocument()
    expect(requests.logIn).toHaveBeenCalledWith({
      email: DEMO_MANAGER.email,
      password: DEMO_MANAGER.password,
    })
  })

  it('fills in the demo manager with one click, replacing input and errors', async () => {
    addAccount(DEMO_MANAGER.email, DEMO_MANAGER.password, 'manager')
    await fillLogin('typed@example.com', '')
    await submit('Log in')
    expect(field('Password')).toBeInvalid()

    await submit('Fill in demo manager login')
    expect(field('Email')).toHaveValue(DEMO_MANAGER.email)
    expect(field('Password')).toHaveValue(DEMO_MANAGER.password)
    expect(field('Password')).toHaveAttribute('type', 'password')
    expect(field('Password')).toBeValid()
    expect(requests.logIn).not.toHaveBeenCalled()

    await submit('Log in')
    expect(await findHeading('My use cases')).toBeInTheDocument()
    expect(navItems()).toContain('Dashboard')
    expect(requests.logIn).toHaveBeenCalledWith({
      email: DEMO_MANAGER.email,
      password: DEMO_MANAGER.password,
    })
  })

  it('sends a short password, because only sign-up checks the length', async () => {
    addAccount('emma@example.com', 'abc')
    await fillLogin('emma@example.com', 'abc')
    await submit('Log in')

    expect(await findHeading('My use cases')).toBeInTheDocument()
    expect(requests.logIn).toHaveBeenCalledWith({ email: 'emma@example.com', password: 'abc' })
  })

  it('requires email and password', async () => {
    await fillLogin('', '')
    await submit('Log in')
    expect(field('Email')).toHaveAccessibleDescription('Enter your email address.')
    expect(field('Password')).toHaveAccessibleDescription('Enter your password.')
    expect(requests.logIn).not.toHaveBeenCalled()
  })

  it('does not say whether the email or the password was wrong', async () => {
    await fillLogin('emma@example.com', 'wrong')
    await submit('Log in')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The email or password is incorrect.',
    )
    expect(field('Email')).toHaveValue('emma@example.com')
  })

  it('does not mention the password length when Supabase rejects the values', async () => {
    requests.logIn.mockResolvedValueOnce({
      data: { session: null },
      error: apiError('validation_failed'),
    })
    await fillLogin('emma', 'abc')
    await submit('Log in')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^Check the email address and password\.$/,
    )
  })
})

describe('show and hide password', () => {
  it.each([
    ['/login', 'Login'],
    ['/signup', 'Sign-up'],
  ])('on %s, hides the password by default and toggles it without submitting', async (path, heading) => {
    renderAt(path)
    await findHeading(heading)
    const toggles = screen.getAllByRole('button', { name: /password$/ })
    expect(toggles).toHaveLength(1)
    expect(field('Password')).toHaveAttribute('type', 'password')

    await userEvent.type(field('Password'), 'secret123')
    await submit('Show password')
    expect(field('Password')).toHaveAttribute('type', 'text')
    expect(field('Password')).toHaveValue('secret123')
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await submit('Hide password')
    expect(field('Password')).toHaveAttribute('type', 'password')
    expect(field('Password')).toHaveValue('secret123')
    expect(screen.getByRole('button', { name: 'Show password' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(requests.logIn).not.toHaveBeenCalled()
    expect(requests.signUp).not.toHaveBeenCalled()
    expect(screen.queryByText(/^Enter /)).not.toBeInTheDocument()
  })
})

describe('page access', () => {
  const LOGIN = 'Login'
  const OWN = 'My use cases'
  const MISSING = 'Page not found'

  it.each([
    // path, logged out, employee, manager
    ['/', LOGIN, OWN, OWN],
    ['/login', LOGIN, OWN, OWN],
    ['/signup', 'Sign-up', OWN, OWN],
    ['/use-cases', LOGIN, OWN, OWN],
    ['/use-cases/new', LOGIN, 'Add use case', 'Add use case'],
    ['/use-cases/unknown/edit', LOGIN, 'Use case not found', 'Use case not found'],
    ['/review', LOGIN, OWN, 'Manager review'],
    ['/review/?a=1#top', LOGIN, OWN, 'Manager review'],
    ['/dashboard', LOGIN, OWN, 'Dashboard'],
    ['/unknown', MISSING, MISSING, MISSING],
  ])('%s opens %s, %s or %s', async (path, loggedOut, employee, manager) => {
    for (const [role, title] of [
      [null, loggedOut],
      ['employee', employee],
      ['manager', manager],
    ] as const) {
      cleanup()
      resetSupabase()
      if (role) storeSession(role)
      renderAt(path)
      expect(await findHeading(title)).toBeInTheDocument()
    }
  })
})

describe('navigation', () => {
  it.each([
    ['a visitor', null, ['Login', 'Sign-up']],
    ['an employee', 'employee', ['My use cases', 'Log out']],
    ['a manager', 'manager', ['My use cases', 'Manager review', 'Dashboard', 'Log out']],
  ] as const)('shows %s only the links they can use', async (_, role, items) => {
    if (role) storeSession(role)
    renderAt('/unknown')
    await waitFor(() => expect(navItems()).toEqual(items))
  })

  it('opens the login page when logging out on the not-found page', async () => {
    storeSession('employee')
    renderAt('/unknown')
    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))
    expect(await findHeading('Login')).toBeInTheDocument()
  })
})

describe('session', () => {
  it('shows only a loading state until the role is known, then the opened page', async () => {
    storeSession('manager')
    let finish = () => {}
    requests.readRole.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = () => resolve({ data: { role: 'manager' }, error: null })
      }),
    )
    renderAt('/dashboard')
    await waitFor(() => expect(requests.readRole).toHaveBeenCalled())
    expect(screen.getByRole('status')).toHaveTextContent('Loading')
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    expect(navItems()).toEqual([])

    finish()
    expect(await findHeading('Dashboard')).toBeInTheDocument()
  })

  it('closes the page when the user logs out in another tab', async () => {
    storeSession('manager')
    renderAt('/dashboard')
    await findHeading('Dashboard')
    act(() => setSession(null))
    expect(await findHeading('Login')).toBeInTheDocument()
  })

  it('keeps the page when the same session is reported again', async () => {
    const id = storeSession('manager')
    renderAt('/dashboard')
    const before = await findHeading('Dashboard')
    act(() => setSession(id))
    expect(before).toBeInTheDocument()
    expect(requests.readRole).toHaveBeenCalledTimes(1)
  })

  it('does not carry the manager role over to the next user', async () => {
    storeSession('manager')
    const employee = addAccount('emma@example.com', 'password')
    renderAt('/dashboard')
    await findHeading('Dashboard')

    act(() => setSession(employee))
    expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument()
    expect(await findHeading('My use cases')).toBeInTheDocument()
    expect(navItems()).toEqual(['My use cases', 'Log out'])
  })

  it.each([
    ['the request fails', { data: null, error: new Error('raw text') }],
    ['the role is unknown', { data: { role: 'admin' }, error: null }],
  ])('gives no access when %s, and can try again', async (_, response) => {
    storeSession('manager')
    requests.readRole.mockResolvedValueOnce(response)
    renderAt('/dashboard')
    expect(await findHeading('Your account could not be loaded')).toBeInTheDocument()
    expect(screen.queryByText('raw text')).not.toBeInTheDocument()
    expect(navItems()).toEqual(['Log out'])

    await submit('Try again')
    expect(await findHeading('Dashboard')).toBeInTheDocument()
  })

  it('lets a user without a profile log out', async () => {
    roles.delete(storeSession('employee'))
    renderAt('/use-cases')
    await findHeading('Your account could not be loaded')
    await submit('Log out')
    expect(await findHeading('Login')).toBeInTheDocument()
  })
})

describe('missing Supabase variables', () => {
  it.each([
    ['/use-cases', 'Login'],
    ['/signup', 'Sign-up'],
  ])('%s still opens and explains the problem', async (path, title) => {
    removeSetup()
    renderAt(path)
    expect(await findHeading(title)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/not set up yet/)
    expect(screen.getByRole('alert')).not.toHaveTextContent('VITE_')
  })
})
