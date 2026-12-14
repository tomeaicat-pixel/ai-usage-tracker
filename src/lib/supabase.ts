import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | undefined

function requireValue(name: string, value: string | undefined): string {
  if (!value?.trim()) {
    throw new Error(
      `Missing environment variable ${name}. Set it in .env locally, or in the Netlify site settings.`,
    )
  }
  return value
}

/**
 * Returns the shared Supabase client, creating it on first use. Pages that do
 * not need Supabase therefore keep working when the variables are missing.
 */
export function getSupabase(): SupabaseClient {
  client ??= createClient(
    requireValue('VITE_SUPABASE_URL', import.meta.env.VITE_SUPABASE_URL),
    requireValue('VITE_SUPABASE_ANON_KEY', import.meta.env.VITE_SUPABASE_ANON_KEY),
  )
  return client
}
