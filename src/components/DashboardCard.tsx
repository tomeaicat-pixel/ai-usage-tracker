import { createContext, useContext, useId, type ReactNode } from 'react'
import { PANEL } from '../lib/styles'

// The card's title id, so a table inside it is named by the title.
const TitleId = createContext<string | undefined>(undefined)

/**
 * One dashboard number or table: a title, a line that says exactly what is
 * counted, then the content. Every dashboard number uses this card.
 */
export default function DashboardCard({
  title,
  label,
  children,
}: {
  title: string
  label: string
  children: ReactNode
}) {
  const id = useId()
  const titleId = `${id}-title`
  const labelId = `${id}-label`

  return (
    <section
      aria-labelledby={titleId}
      aria-describedby={labelId}
      className={PANEL}
    >
      <h2 id={titleId} className="text-base font-semibold">
        {title}
      </h2>
      <p id={labelId} className="mt-1 text-sm text-zinc-400">
        {label}
      </p>
      <div className="mt-4">
        <TitleId.Provider value={titleId}>{children}</TitleId.Provider>
      </div>
    </section>
  )
}

/** The single number of a card. */
export function CardValue({ children }: { children: ReactNode }) {
  return <p className="font-mono text-5xl font-semibold tracking-tight text-lime-300">{children}</p>
}

/** A short note in a card, for example when there is nothing to count. */
export function CardNote({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-sm text-zinc-400">{children}</p>
}

/**
 * A table in a card, named by the card title. The first column is text, the
 * others are numbers and are aligned right.
 */
export function CardTable({ headers, rows }: { headers: string[]; rows: [string, ...string[]][] }) {
  const titleId = useContext(TitleId)
  const align = (index: number) => (index === 0 ? 'text-left' : 'text-right')

  return (
    <table aria-labelledby={titleId} className="w-full text-sm">
      <thead>
        <tr className="border-b border-white/15 text-xs tracking-wide text-zinc-400 uppercase">
          {headers.map((header, index) => (
            <th key={header} scope="col" className={`py-2 font-medium ${align(index)}`}>
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, ...values]) => (
          <tr key={name} className="border-b border-white/5 last:border-0">
            <th scope="row" className="min-w-20 py-2 pr-4 text-left font-normal wrap-anywhere">
              {name}
            </th>
            {values.map((value, index) => (
              <td key={headers[index + 1]} className="py-2 text-right font-mono tabular-nums">
                {value}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
