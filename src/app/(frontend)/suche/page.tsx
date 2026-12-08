import type { Metadata } from 'next'
import Link from 'next/link'
import { searchDocumentPages, extractSearchTokens } from '@/lib/queries/search'
import { documentPath, formatRevisionDate, languageName, revisionPath, variantLabel } from '@/lib/variants'
import { documentTypeLabels } from '@/lib/report-info'
import { getHighlightBoxes } from '@/lib/wordpos'
import {
  jurisdictions,
  jurisdictionToSlug,
  normalizeJurisdictions,
} from '@/lib/jurisdictions'
import Pagination from '@/components/Pagination'
import SearchResultImage from '@/components/SearchResultImage'
import FilterPanel from '@/components/filters/FilterPanel'
import { FilterSubmit } from '@/components/filters/FilterBar'
import SearchInput from '@/components/filters/SearchInput'
import MultiSelectFilter from '@/components/filters/MultiSelectFilter'
import YearRangeFilter from '@/components/filters/YearRangeFilter'
import CheckboxFilter from '@/components/filters/CheckboxFilter'
import { getYearBounds } from '@/lib/queries/documents'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Suche -- Verfassungsschutzberichte.de',
  description: 'Durchsuche alle Verfassungsschutzberichte von Bund und Ländern im Volltext.',
  robots: { index: false, follow: false },
}

interface SearchPageProps {
  searchParams: Promise<{
    q?: string
    jurisdiction?: string | string[]
    min_year?: string
    max_year?: string
    publikationen?: string
    fruehere?: string
    seite?: string
  }>
}

export default async function SuchePage({ searchParams }: SearchPageProps) {
  const params = await searchParams
  const q = params.q ?? ''
  const selectedJurisdictions = normalizeJurisdictions(params.jurisdiction)
  const minYearStr = params.min_year || ''
  const maxYearStr = params.max_year || ''
  const includePublications = params.publikationen === '1'
  const includeEarlierStates = params.fruehere === '1'
  const page = parseInt(params.seite || '1', 10) || 1
  const perPage = 20

  const minYear = minYearStr ? parseInt(minYearStr, 10) : null
  const maxYear = maxYearStr ? parseInt(maxYearStr, 10) : null

  const hasQuery = q.length > 0

  let results: Awaited<ReturnType<typeof searchDocumentPages>> | null = null
  let tokens: string[] = []

  if (hasQuery) {
    results = await searchDocumentPages(q, {
      jurisdictions: selectedJurisdictions,
      minYear: isNaN(minYear as number) ? null : minYear,
      maxYear: isNaN(maxYear as number) ? null : maxYear,
      includePublications,
      includeEarlierStates,
      page,
      perPage,
    })

    tokens = extractSearchTokens(q)

    // Enrich results with highlight boxes
    for (const r of results.results) {
      r.highlight_boxes = await getHighlightBoxes(r.file_url, tokens)
    }
  }

  const totalPages = results ? Math.ceil(results.total / perPage) : 0

  // Build base URL for pagination
  const paginationParams = new URLSearchParams()
  if (q) paginationParams.set('q', q)
  for (const j of selectedJurisdictions) paginationParams.append('jurisdiction', j)
  if (minYearStr) paginationParams.set('min_year', minYearStr)
  if (maxYearStr) paginationParams.set('max_year', maxYearStr)
  if (includePublications) paginationParams.set('publikationen', '1')
  if (includeEarlierStates) paginationParams.set('fruehere', '1')
  const baseUrl = `/suche?${paginationParams.toString()}`

  const yearBounds = await getYearBounds(includePublications || includeEarlierStates)

  return (
    <>
      {/* Page Header */}
      <section className="pt-16 pb-8">
        <div className="max-w-6xl mx-auto px-6">
          <h1 className="font-headline font-bold text-4xl tracking-tight mb-2">Suche</h1>
          <p className="text-gray-600 dark:text-gray-400 text-lg">
            Durchsuche alle Verfassungsschutzberichte
          </p>
        </div>
      </section>

      {/* Search Form */}
      <section className="pb-12">
        <div className="max-w-6xl mx-auto px-6">
          <FilterPanel action="/suche">
            {/* Search input row */}
            <div className="flex gap-3">
              <SearchInput
                id="search-input"
                label="Suchbegriff"
                defaultValue={q}
                placeholder="Suchbegriff eingeben..."
                autocomplete
              />
              <FilterSubmit className="px-8 py-3.5 text-base">Suchen</FilterSubmit>
            </div>
            {/* Filters row */}
            <div className="flex flex-wrap items-end gap-3">
              <MultiSelectFilter
                id="filter-jurisdiction"
                name="jurisdiction"
                label="Behörde"
                allLabel="Alle Behörden"
                countNoun="Behörden"
                options={jurisdictions}
                selected={selectedJurisdictions}
              />
              <YearRangeFilter
                minLimit={yearBounds.minYear}
                maxLimit={yearBounds.maxYear}
                defaultMin={minYearStr}
                defaultMax={maxYearStr}
              />
              <CheckboxFilter
                id="filter-publications"
                name="publikationen"
                label="Publikationen einbeziehen"
                defaultChecked={includePublications}
              />
              <CheckboxFilter
                id="filter-earlier-states"
                name="fruehere"
                label="Frühere Fassungen einbeziehen"
                defaultChecked={includeEarlierStates}
              />
            </div>
          </FilterPanel>
        </div>
      </section>

      {/* Results */}
      {hasQuery && results && (
        <>
          {/* Results Header */}
          <section className="pb-6">
            <div className="max-w-6xl mx-auto px-6">
              <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
                <p className="text-lg font-medium">
                  {results.total} {results.total === 1 ? 'Ergebnis' : 'Ergebnisse'} für &bdquo;{q}
                  &ldquo;
                </p>
                {totalPages > 1 && (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Seite {page} von {totalPages}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Search Results */}
          <section className="pb-16">
            <div className="max-w-6xl mx-auto px-6 space-y-6">
              {results.results.map((result) => {
                const variant = { documentType: result.document_type, language: result.language, slug: result.slug }
                const publication = result.slug !== ''
                const edition = publication
                  ? [documentTypeLabels[result.document_type] ?? result.document_type, result.language === 'de' ? '' : languageName(result.language)].filter(Boolean).join(' · ')
                  : variantLabel(variant)
                const jurSlug = jurisdictionToSlug(result.jurisdiction)
                const path = result.revision_date
                  ? revisionPath(jurSlug, result.year, variant, result.revision_date)
                  : documentPath(jurSlug, result.year, variant)
                const heading = publication
                  ? result.title
                  : `Verfassungsschutzbericht ${result.jurisdiction} ${result.year}${edition ? ` – ${edition}` : ''}`
                return (
                  <article
                    key={result.id}
                    className="border border-gray-200 dark:border-gray-800 rounded-xl p-6"
                  >
                    <div className="flex flex-col sm:flex-row gap-6">
                      {/* Thumbnail with highlight boxes — click to expand */}
                      <SearchResultImage
                        src={result.file_url}
                        alt={`Seite ${result.page_number} — ${result.jurisdiction} ${result.year}`}
                        highlightBoxes={result.highlight_boxes}
                      />
                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <span className="inline-block px-2.5 py-0.5 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs font-medium rounded-full">
                            {result.jurisdiction}
                          </span>
                          <span className="text-sm text-gray-500 dark:text-gray-400">
                            {result.year}
                          </span>
                          <span className="text-sm text-gray-500 dark:text-gray-400">
                            &middot; Seite {result.page_number}
                          </span>
                          {edition && (
                            <span className="inline-block px-2.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-medium rounded-full">
                              {edition}
                            </span>
                          )}
                          {result.revision_date && (
                            <span className="inline-block px-2.5 py-0.5 bg-rose-700 text-white text-xs font-semibold rounded-full">
                              Veraltete Fassung vom {formatRevisionDate(result.revision_date)}
                            </span>
                          )}
                        </div>
                        <h2 className="text-lg font-bold mb-3">
                          <Link
                            href={`${path}#${result.page_number}`}
                            className="text-gray-900 dark:text-gray-100 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                          >
                            {heading}
                          </Link>
                        </h2>
                        <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                          {result.snippets.map((snippet, i) => (
                            <p
                              key={i}
                              dangerouslySetInnerHTML={{
                                __html:
                                  '&hellip;' +
                                  snippet
                                    .replace(
                                      /<b>/g,
                                      '<mark class="bg-yellow-100 text-gray-900 dark:bg-yellow-900/50 dark:text-yellow-100 px-0.5 rounded">'
                                    )
                                    .replace(/<\/b>/g, '</mark>') +
                                  '&hellip;',
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>

          {/* Pagination */}
          {totalPages > 1 && (
            <section className="pb-20">
              <div className="max-w-6xl mx-auto px-6 flex justify-center">
                <Pagination currentPage={page} totalPages={totalPages} baseUrl={baseUrl} />
              </div>
            </section>
          )}
        </>
      )}
    </>
  )
}
