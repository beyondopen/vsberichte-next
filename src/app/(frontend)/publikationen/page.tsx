import type { Metadata } from 'next'
import Link from 'next/link'
import { getPublicationFacets, getPublications, getYearBounds } from '@/lib/queries/documents'
import { documentTypeLabels } from '@/lib/report-info'
import { jurisdictions, jurisdictionToSlug, normalizeJurisdictions } from '@/lib/jurisdictions'
import { PRIMARY_LANGUAGE, PUBLICATION_TYPES, documentPath, languageName } from '@/lib/variants'
import FilterPanel from '@/components/filters/FilterPanel'
import { FilterSubmit } from '@/components/filters/FilterBar'
import SelectFilter from '@/components/filters/SelectFilter'
import MultiSelectFilter from '@/components/filters/MultiSelectFilter'
import YearRangeFilter from '@/components/filters/YearRangeFilter'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Publikationen -- Verfassungsschutzberichte.de',
  description:
    'Lagebilder, Broschüren, Kompendien und Flyer der Verfassungsschutzbehörden von Bund und Ländern: gesammelt, durchsuchbar und als PDF herunterladbar.',
}

interface PublikationenPageProps {
  searchParams: Promise<{ jurisdiction?: string | string[]; type?: string; language?: string; min_year?: string; max_year?: string }>
}

export default async function PublikationenPage({ searchParams }: PublikationenPageProps) {
  const params = await searchParams
  const selectedJurisdictions = normalizeJurisdictions(params.jurisdiction)
  const language = params.language || undefined
  const minYearStr = params.min_year || ''
  const maxYearStr = params.max_year || ''
  const minYear = parseInt(minYearStr, 10) || undefined
  const maxYear = parseInt(maxYearStr, 10) || undefined
  const type = PUBLICATION_TYPES.includes(params.type ?? '') ? params.type : undefined

  const [publications, facets, yearBounds] = await Promise.all([
    getPublications({ jurisdictions: selectedJurisdictions, documentType: type, language, minYear, maxYear }),
    getPublicationFacets(),
    getYearBounds(true),
  ])
  const filtered = Boolean(selectedJurisdictions.length > 0 || type || language || minYear || maxYear)
  const languageCodes = language && !facets.languages.includes(language) ? [...facets.languages, language] : facets.languages

  const jurisdictionOptions = jurisdictions.filter((j) => facets.jurisdictions.includes(j) || selectedJurisdictions.includes(j))
  const typeOptions = PUBLICATION_TYPES.filter((t) => facets.documentTypes.includes(t) || t === type).map((t) => ({
    value: t,
    label: documentTypeLabels[t] ?? t,
  }))

  const years = [...new Set(publications.map((p) => p.year))]

  return (
    <div>
      <section className="pt-16 pb-10">
        <div className="max-w-6xl mx-auto px-6">
          <h1 className="font-headline font-bold text-4xl lg:text-5xl tracking-tight mb-3">Publikationen</h1>
          <p className="text-xl text-gray-600 dark:text-gray-400 mb-4">
            {publications.length} {publications.length === 1 ? 'Publikation' : 'Publikationen'}
            {filtered ? ' mit diesen Filtern' : ' von Bund und Ländern'}
          </p>
          <p className="text-gray-600 dark:text-gray-400 leading-relaxed max-w-3xl">
            Neben den Jahresberichten veröffentlichen die Behörden Lagebilder, Broschüren, Kompendien und Flyer.
            Wir sammeln sie hier getrennt von den Berichten: Sie fließen nicht in die Analyse und die Kennzahlen ein.
            Die Jahreszahl ist das Erscheinungsjahr.
          </p>
        </div>
      </section>

      {(jurisdictionOptions.length > 0 || typeOptions.length > 0) && (
        <section className="pb-8">
          <div className="max-w-6xl mx-auto px-6">
            <FilterPanel action="/publikationen">
              <div className="flex flex-wrap items-end gap-3">
                <SelectFilter
                  id="filter-type"
                  name="type"
                  label="Art"
                  allLabel="Alle Arten"
                  options={typeOptions}
                  defaultValue={type ?? ''}
                />
                <MultiSelectFilter
                  id="filter-jurisdiction"
                  name="jurisdiction"
                  label="Behörde"
                  allLabel="Alle Behörden"
                  countNoun="Behörden"
                  options={jurisdictionOptions}
                  selected={selectedJurisdictions}
                />
                {languageCodes.length > 1 && (
                  <SelectFilter
                    id="filter-language"
                    name="language"
                    label="Sprache"
                    allLabel="Alle Sprachen"
                    options={languageCodes.map((code) => ({ value: code, label: languageName(code) }))}
                    defaultValue={language ?? ''}
                  />
                )}
                <YearRangeFilter
                  label="Zeitraum"
                  minLimit={yearBounds.minYear}
                  maxLimit={yearBounds.maxYear}
                  defaultMin={minYearStr}
                  defaultMax={maxYearStr}
                />
                <FilterSubmit>Filtern</FilterSubmit>
              </div>
            </FilterPanel>
          </div>
        </section>
      )}

      <section className="pb-20">
        <div className="max-w-6xl mx-auto px-6">
          {publications.length === 0 ? (
            <p className="text-gray-600 dark:text-gray-400 max-w-3xl">
              {filtered ? (
                <>
                  Keine Publikationen mit diesen Filtern.{' '}
                  <Link href="/publikationen" className="text-blue-700 dark:text-blue-400 underline underline-offset-2">
                    Alle Publikationen anzeigen
                  </Link>
                </>
              ) : (
                'Noch keine Publikationen im Archiv. Sie erscheinen hier, sobald sie eingelesen sind.'
              )}
            </p>
          ) : (
            years.map((year) => (
              <section key={year} aria-labelledby={`year-${year}`} className="mb-10">
                <h2 id={`year-${year}`} className="font-headline font-bold text-2xl tracking-tight mb-4">
                  {year}
                </h2>
                <ul className="divide-y divide-gray-200 dark:divide-gray-800 border-y border-gray-200 dark:border-gray-800">
                  {publications
                    .filter((p) => p.year === year)
                    .map((p) => {
                      const href = documentPath(jurisdictionToSlug(p.jurisdiction), p.year, {
                        documentType: p.document_type,
                        language: p.language,
                        slug: p.slug,
                      })
                      const language = p.language === PRIMARY_LANGUAGE ? '' : languageName(p.language)
                      return (
                        <li key={p.id} className="py-4">
                          <h3 className="text-lg font-bold">
                            <Link
                              href={href}
                              className="text-gray-900 dark:text-gray-100 hover:text-blue-700 dark:hover:text-blue-400 underline-offset-2 hover:underline"
                            >
                              {p.title}
                            </Link>
                          </h3>
                          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                            {[documentTypeLabels[p.document_type] ?? p.document_type, p.jurisdiction, language, `${p.num_pages} Seiten`]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </li>
                      )
                    })}
                </ul>
              </section>
            ))
          )}
        </div>
      </section>
    </div>
  )
}
