import { getSupabase } from './supabase'

/** Must match the bucket that the migration creates. */
export const SCREENSHOT_BUCKET = 'use-case-screenshots'

/** Must match allowed_mime_types of the bucket. */
export const SCREENSHOT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const

/** 5 MB. Must match file_size_limit of the bucket. */
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024

/** How long a link to a screenshot works, in seconds. */
const LINK_LIFETIME = 60 * 60

const EXTENSIONS: Record<(typeof SCREENSHOT_TYPES)[number], string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

const typeOf = (file: File) => SCREENSHOT_TYPES.find((type) => type === file.type)

/** A message for a file the bucket would refuse, or null when it is fine. */
export function checkScreenshot(file: File): string | null {
  if (!typeOf(file)) return 'Choose a PNG, JPG, WebP or GIF image.'
  if (file.size > MAX_SCREENSHOT_BYTES) return 'Choose an image of 5 MB or less.'
  return null
}

/** Uploads into the user's own folder, under a new name, and returns its path. */
export async function uploadScreenshot(userId: string, file: File): Promise<string> {
  const type = typeOf(file)
  if (!type) throw new Error('Unsupported screenshot type')
  const path = `${userId}/${crypto.randomUUID()}.${EXTENSIONS[type]}`
  const { error } = await getSupabase()
    .storage.from(SCREENSHOT_BUCKET)
    .upload(path, file, { contentType: type, upsert: false })
  if (error) throw error
  return path
}

/**
 * Deletes a file that is no longer attached. Never fails: the use case change
 * that made it unneeded has already been saved, and a leftover file is
 * unreachable for managers.
 */
export async function removeScreenshot(path: string | null | undefined): Promise<void> {
  if (!path) return
  try {
    const { error } = await getSupabase().storage.from(SCREENSHOT_BUCKET).remove([path])
    if (error) throw error
  } catch (error) {
    console.error('The screenshot could not be deleted', error)
  }
}

/** A temporary link to the image, for the author or a manager. */
export async function loadScreenshotUrl(path: string): Promise<string> {
  const { data, error } = await getSupabase()
    .storage.from(SCREENSHOT_BUCKET)
    .createSignedUrl(path, LINK_LIFETIME)
  if (error) throw error
  return data.signedUrl
}
