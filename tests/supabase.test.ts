import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const VARIABLES = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'] as const

// The client is cached in the module, so each test loads a fresh copy.
async function loadGetSupabase() {
  vi.resetModules()
  return (await import('../src/lib/supabase')).getSupabase
}

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('getSupabase', () => {
  it.each(VARIABLES)('names %s when it is missing or empty', async (name) => {
    for (const value of [undefined, '', ' ']) {
      vi.stubEnv(name, value)
      const getSupabase = await loadGetSupabase()
      expect(() => getSupabase()).toThrow(name)
    }
  })

  it('returns one shared client when both variables are set', async () => {
    const getSupabase = await loadGetSupabase()
    expect(getSupabase()).toBe(getSupabase())
  })
})
