import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js'
import { ROLES, type Role } from './roles'
import { getSupabase } from './supabase'

/** Also set by hand in the Supabase dashboard. */
export const MIN_PASSWORD_LENGTH = 8

export const SETUP_MESSAGE =
  'The app is not set up yet, so logging in does not work. Please contact the administrator.'

const NOT_CONFIRMED_MESSAGE =
  'Your account must be confirmed before you can log in. Please contact the administrator.'

export interface AuthFailure {
  message: string
  /** The email already has an account, so logging in is the way forward. */
  suggestLogin?: boolean
}

/** Returns why it failed, or null when the user is now logged in. */
export async function signUp(
  fullName: string,
  email: string,
  password: string,
): Promise<AuthFailure | null> {
  const { data, error } = await getSupabase().auth.signUp({
    email: email.trim(),
    password,
    // The database trigger that creates the profile reads this key.
    options: { data: { full_name: fullName.trim() } },
  })
  if (error) return describeAuthError(error, 'signup')
  // Happens when email confirmation is still on in Supabase.
  return data.session ? null : { message: NOT_CONFIRMED_MESSAGE }
}

/** Returns why it failed, or null when the user is now logged in. */
export async function logIn(email: string, password: string): Promise<AuthFailure | null> {
  const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password })
  return error ? describeAuthError(error, 'login') : null
}

/**
 * Logs out in this browser only. The "local" scope removes the stored session
 * before it contacts the server, so this also works without a connection.
 */
export async function logOut(): Promise<void> {
  const { error } = await getSupabase().auth.signOut({ scope: 'local' })
  if (error) console.error('The session could not be ended on the server', error)
}

export async function loadRole(userId: string): Promise<Role> {
  // Filtered by id, because managers can read every profile.
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error

  const role = ROLES.find((known) => known === data?.role)
  if (!role) throw new Error('The user has no profile with a known role')
  return role
}

/** Uses the error codes, because Supabase can change its message texts. */
export function describeAuthError(error: unknown, form: 'login' | 'signup'): AuthFailure {
  if (isAuthRetryableFetchError(error)) {
    return { message: 'The server could not be reached. Check your connection and try again.' }
  }

  if (isAuthError(error)) {
    switch (error.code) {
      case 'invalid_credentials':
        return { message: 'The email or password is incorrect.' }
      case 'user_already_exists':
      case 'email_exists':
        return { message: 'This email is already in use.', suggestLogin: true }
      case 'weak_password':
        return {
          message: `This password is too weak. Use at least ${MIN_PASSWORD_LENGTH} characters.`,
        }
      case 'email_address_invalid':
        return { message: 'Enter a valid email address.' }
      case 'validation_failed':
        return {
          message:
            form === 'signup'
              ? `Check the email address, and use a password of ${MIN_PASSWORD_LENGTH} to 72 characters.`
              : 'Check the email address and password.',
        }
      case 'email_not_confirmed':
        return { message: NOT_CONFIRMED_MESSAGE }
    }
    if (error.status === 429) {
      return { message: 'Too many attempts. Wait a few minutes and try again.' }
    }
  }

  console.error(error)
  return { message: 'Something went wrong. Please try again.' }
}
