import { createContext, useContext, useId, type ReactNode } from 'react'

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
      className="rounded border border-slate-200 bg-white p-4"
    >
      <h2 id={titleId} className="text-lg font-semibold">
        {title}
      </h2>
      <p id={labelId} className="mt-1 text-sm text-slate-600">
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
  return <p className="text-3xl font-semibold">{children}</p>
}

/** A short note in a card, for example when there is nothing to count. */
export function CardNote({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-sm text-slate-600">{children}</p>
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
        <tr className="border-b border-slate-200">
          {headers.map((header, index) => (
            <th key={header} scope="col" className={`py-2 font-medium ${align(index)}`}>
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, ...values]) => (
          <tr key={name} className="border-b border-slate-100 last:border-0">
            <th scope="row" className="py-2 pr-4 text-left font-normal wrap-anywhere">
              {name}
            </th>
            {values.map((value, index) => (
              <td key={headers[index + 1]} className="py-2 text-right tabular-nums">
                {value}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
