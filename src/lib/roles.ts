/** Must match the check constraint on profiles.role. */
export const ROLES = ['employee', 'manager'] as const

export type Role = (typeof ROLES)[number]
