import Link from 'next/link'
import type { JurisdictionIndex } from '@/lib/queries/documents'
import { reportInfo } from '@/lib/report-info'

const PRESENT = 'bg-blue-700 group-hover:bg-blue-900 dark:bg-blue-400 dark:group-hover:bg-blue-200'
const MISSING = 'bg-gray-200 dark:bg-gray-800'
const UNPUBLISHED = 'border border-gray-300 dark:border-gray-700'

const shortName = new Map(reportInfo.abbreviations.map(([abbr, name]) => [name, abbr]))

/**
 * Years from `first` to `last` that the archive lacks, as ranges ("1983–1986, 2013").
 * Years without a published report are not gaps.
 */
export function gapRanges(held: number[], first: number, last: number, unpublished: number[] = []): string {
  const present = new Set([...held, ...unpublished])
  const ranges: string[] = []
  let start: number | null = null
  for (let y = first; y <= last + 1; y++) {
    if (y <= last && !present.has(y)) {
      if (start === null) start = y
    } else if (start !== null) {
      ranges.push(start === y - 1 ? String(start) : `${start}–${y - 1}`)
      start = null
    }
  }
  return ranges.join(', ')
}

/** Held years plus the further years that combined reports ("1992/1993") cover. */
export function coveredYears(jurisdiction: string, held: number[]): number[] {
  const overrides = reportInfo.titleOverrides[jurisdiction] ?? {}
  const extra = held.flatMap((year) =>
    (overrides[year]?.title.match(/\d{4}/g) ?? []).map(Number),
  )
  return [...new Set([...held, ...extra])]
}

interface CoverageMatrixProps {
  index: JurisdictionIndex[]
  minYear: number
  maxYear: number
}

/**
 * One row per authority, one cell per year from its first report on: filled where
 * the archive holds that year's report. Each row links to the authority's reports.
 */
export default function CoverageMatrix({ index, minYear, maxYear }: CoverageMatrixProps) {
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i)
  const decades = years.filter((y) => y % 10 === 0)

  return (
    <div>
      <ul className="space-y-0.5">
        {index.map(({ jurisdiction, years: held }) => {
          const covered = coveredYears(jurisdiction, held)
          const present = new Set(covered)
          const unpublished = reportInfo.noReports[jurisdiction] ?? []
          const notPublished = new Set(unpublished)
          const firstYear = reportInfo.startYear[jurisdiction] ?? Math.min(...held, maxYear)
          const label = shortName.get(jurisdiction) ?? jurisdiction
          const range = held.length
            ? `, ${Math.min(...held)}–${Math.max(...held)}`
            : ''
          const gaps = gapRanges(covered, firstYear, maxYear, unpublished)
          return (
            <li key={jurisdiction}>
              <Link
                href={`/berichte#${jurisdiction.toLowerCase()}`}
                className="group flex min-h-6 items-center gap-3 rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <span className="sr-only">
                  {label === jurisdiction ? label : `${label}, ${jurisdiction}`}: {held.length} Berichte{range}
                  {gaps ? `; es fehlen ${gaps}` : ''}
                </span>
                <span
                  aria-hidden="true"
                  className="w-10 sm:w-44 shrink-0 text-xs font-medium tabular-nums text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white"
                >
                  <span className="sm:hidden">{label}</span>
                  <span className="hidden sm:inline">{jurisdiction}</span>
                </span>
                <span aria-hidden="true" className="flex flex-1 gap-px">
                  {years.map((year) => (
                    <span
                      key={year}
                      className={`h-3.5 min-w-0 flex-1 ${
                        present.has(year)
                          ? PRESENT
                          : year < firstYear
                            ? ''
                            : notPublished.has(year)
                              ? UNPUBLISHED
                              : MISSING
                      }`}
                    />
                  ))}
                </span>
                <span
                  aria-hidden="true"
                  className="w-8 shrink-0 text-right text-xs tabular-nums text-gray-600 dark:text-gray-400"
                >
                  {held.length}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      <div aria-hidden="true" className="mt-2 flex items-center gap-3">
        <span className="w-10 sm:w-44 shrink-0" />
        <span className="relative h-4 flex-1 text-xs tabular-nums text-gray-600 dark:text-gray-400">
          {decades.map((year) => (
            <span
              key={year}
              className={`absolute -translate-x-1/2 ${year % 20 ? 'max-sm:hidden' : ''}`}
              style={{ left: `${((year - minYear + 0.5) / years.length) * 100}%` }}
            >
              {year}
            </span>
          ))}
        </span>
        <span className="w-8 shrink-0" />
      </div>
      <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-600 dark:text-gray-400">
        <li className="flex items-center gap-2"><span aria-hidden="true" className={`h-3 w-3 ${PRESENT}`} />im Archiv</li>
        <li className="flex items-center gap-2"><span aria-hidden="true" className={`h-3 w-3 ${MISSING}`} />fehlt im Archiv</li>
        <li className="flex items-center gap-2"><span aria-hidden="true" className={`h-3 w-3 ${UNPUBLISHED}`} />kein Bericht erschienen</li>
      </ul>
    </div>
  )
}
