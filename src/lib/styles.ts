import type { Status } from './useCases'

// Dark "bento" theme: a near-black page, panels a little lighter with a thin
// light border, lime for actions and focus. See _specs/dark-bento-design.md.

export const FOCUS_RING =
  'rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-300'

export const TEXT_LINK = `${FOCUS_RING} text-lime-300 underline underline-offset-2 hover:text-lime-200`

export const PRIMARY_BUTTON = `${FOCUS_RING} rounded-lg bg-lime-300 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-lime-200 aria-disabled:cursor-not-allowed aria-disabled:bg-zinc-700 aria-disabled:text-zinc-300`

export const SECONDARY_BUTTON = `${FOCUS_RING} rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-100 hover:bg-white/10 aria-disabled:cursor-not-allowed aria-disabled:text-zinc-500`

export const INPUT =
  'mt-1 block w-full rounded-lg border border-white/15 bg-zinc-950 px-3 py-2 text-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-lime-300 aria-invalid:border-red-400'

export const ALERT = 'rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-2 text-red-300'

/** A bento panel: use case items, review items, dashboard cards. */
export const PANEL = 'rounded-2xl border border-white/10 bg-zinc-900 p-5'

/** Secondary text, such as labels and hints. */
export const MUTED = 'text-zinc-400'

/** One colour per status, like the coloured tiles of the reference design. */
const STATUS_COLOURS: Record<Status, string> = {
  Idea: 'bg-purple-400 text-zinc-950',
  Testing: 'bg-amber-300 text-zinc-950',
  'In use': 'bg-lime-300 text-zinc-950',
  Rejected: 'bg-orange-400 text-zinc-950',
}

export const statusBadge = (status: Status) =>
  `shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${STATUS_COLOURS[status]}`
