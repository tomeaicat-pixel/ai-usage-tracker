/**
 * The demo manager account shown on the login page, so a grader can test the
 * manager role. Public on purpose: the password is used for nothing else.
 *
 * The account is created through normal sign-up and given the manager role
 * by hand in the Supabase dashboard. See "Demo manager" in README.md.
 */
export const DEMO_MANAGER = {
  fullName: 'Demo Manager',
  email: 'demo.manager@example.com',
  password: '3PDAsL9nX*EhQJ!',
} as const
