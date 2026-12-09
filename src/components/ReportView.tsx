import Link from 'next/link'
import { getDocument, getDocumentPages, getWordCount, getRelatedYears, getEditions, getRevisions, type Document, type Source } from '@/lib/queries/documents'
import { jurisdictionToSlug } from '@/lib/jurisdictions'
import { getComparison } from '@/lib/comparison'
import RevisionChanges from '@/components/RevisionChanges'
import { documentTypeLabels } from '@/lib/report-info'
import { documentKey, documentPath, formatRevisionDate, languageName, revisionPath, variantLabel, variantSlug } from '@/lib/variants'
import { PageImage } from '@/components/PageImage'

const SOURCE_KIND_LABELS: Record<Source['kind'], string> = {
  urteil: 'Urteil',
  beschluss: 'Beschluss',
  pressemitteilung: 'Pressemitteilung',
  presse: 'Presse',
  drucksache: 'Drucksache',
  amtlich: 'Amtliche Mitteilung',
}

const linkClass = 'text-blue-700 dark:text-blue-400 underline underline-offset-2 hover:text-blue-800 dark:hover:text-blue-300'

/** Viewer of one document: header, edition switcher, version history, page images, other years. */
export default async function ReportView({ doc }: { doc: Document }) {
  const { jurisdiction, year } = doc
  const publication = doc.slug !== ''
  const variant = { documentType: doc.document_type, language: doc.language, slug: doc.slug }
  const [pages, wordCount, relatedYears, editions, revisions, current] = await Promise.all([
    getDocumentPages(doc.id),
    getWordCount(doc.id),
    publication ? [] : getRelatedYears(jurisdiction, year),
    publication ? [] : getEditions(jurisdiction, year),
    getRevisions(jurisdiction, year, variant),
    doc.revision_date ? getDocument(jurisdiction, year, variant) : doc,
  ])

  const comparison = doc.revision_date && current ? await getComparison(doc.file_url, doc.id, current.id) : null
  const jurSlug = jurisdictionToSlug(jurisdiction)
  const currentPath = documentPath(jurSlug, year, variant)
  const outdated = doc.revision_date
  const exportKey = documentKey(jurSlug, year, variant)
  const apiPath = ['/api', jurSlug, year, variantSlug(variant), doc.slug].filter(Boolean).join('/')
  const edition = publication
    ? [documentTypeLabels[doc.document_type] ?? doc.document_type, year, doc.language === 'de' ? '' : languageName(doc.language)].filter(Boolean).join(' · ')
    : variantLabel(variant)
  const noun = publication ? 'diese Publikation' : 'diesen Bericht'

  return (
    <div>
      {/* Document Header */}
      <section className="pt-8 pb-12">
        <div className="max-w-6xl mx-auto px-6">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-sm mb-8">
            <Link
              href={publication ? '/publikationen' : '/berichte'}
              className="inline-flex items-center text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors"
            >
              <svg
                className="w-4 h-4 mr-1"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
              {publication ? 'Publikationen' : 'Berichte'}
            </Link>
            <span className="text-gray-400 dark:text-gray-600">/</span>
            <Link
              href={publication ? `/publikationen?jurisdiction=${encodeURIComponent(jurisdiction)}` : `/${jurSlug}`}
              className="text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors"
            >
              {jurisdiction}
            </Link>
          </nav>

          {outdated && (
            <div
              role="note"
              aria-labelledby="outdated-heading"
              className="mb-8 max-w-3xl rounded-lg border-2 border-rose-600 bg-rose-50 dark:bg-rose-950/40 p-5 text-rose-950 dark:text-rose-50"
            >
              <p id="outdated-heading" className="font-bold text-lg">
                Veraltete Fassung vom {formatRevisionDate(outdated)}
              </p>
              <p className="mt-1 leading-relaxed">
                Die Behörde hat {noun} später durch eine andere Fassung ersetzt.
                {doc.revision_note && <> Unterschied: {doc.revision_note}</>}
                {!current && <> Die aktuelle Fassung liegt im Archiv noch nicht vor.</>}
              </p>
              {doc.sources.length > 0 && (
                <div className="mt-3">
                  <p className="font-semibold">Belege zur Änderung</p>
                  <ul className="mt-1 space-y-1">
                    {doc.sources.map((s) => (
                      <li key={s.url}>
                        <span className="font-medium">{SOURCE_KIND_LABELS[s.kind]}:</span>{' '}
                        <a href={s.url} className="underline underline-offset-2">
                          {s.title}
                        </a>
                        {s.date && <>, {formatRevisionDate(s.date)}</>}
                        {s.docket && <>, Az. {s.docket}</>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                {current && (
                  <Link href={currentPath} className="font-semibold underline underline-offset-2">
                    Zur aktuellen Fassung
                  </Link>
                )}
                {doc.source_url && (
                  <a href={doc.source_url} className="underline underline-offset-2">
                    Quelle dieser Fassung
                  </a>
                )}
              </p>
            </div>
          )}

          {/* Badge */}
          <div className="mb-4">
            <span className="inline-block bg-blue-700 text-white text-xs font-medium uppercase tracking-wider px-3 py-1 rounded">
              {jurisdiction}
            </span>
          </div>

          {/* Title */}
          <h1 className="font-headline font-bold text-4xl lg:text-5xl tracking-tight mb-4">
            {doc.title}
            {edition && <span className="block text-2xl lg:text-3xl text-gray-500 dark:text-gray-400 mt-2">{edition}</span>}
          </h1>

          {/* Metadata */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-500 dark:text-gray-400 mb-8">
            <span>{doc.num_pages} Seiten</span>
            <span>&middot;</span>
            <span>{wordCount.toLocaleString('de-DE')} W&ouml;rter</span>
          </div>

          {editions.length > 1 && (
            <nav aria-label="Fassungen" className="mb-8">
              <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3">
                Fassungen
              </h2>
              <ul className="flex flex-wrap gap-2">
                {editions.map((e) => {
                  const v = { documentType: e.document_type, language: e.language }
                  const current = e.id === doc.id
                  return (
                    <li key={e.id}>
                      <Link
                        href={documentPath(jurSlug, year, v)}
                        aria-current={current ? 'page' : undefined}
                        className={
                          current
                            ? 'inline-block px-4 py-1.5 text-sm font-medium text-white bg-blue-700 border border-blue-700 rounded-full'
                            : 'inline-block px-4 py-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-full hover:bg-blue-100 dark:hover:bg-blue-950/60 transition-colors'
                        }
                      >
                        {variantLabel(v) || 'Jahresbericht'}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </nav>
          )}

          {revisions.length > 0 && (
            <section aria-labelledby="versions-heading" className="mb-8 max-w-3xl">
              <h2 id="versions-heading" className="text-sm font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3">
                {publication ? 'Versionen dieser Publikation' : 'Versionen dieses Berichts'}
              </h2>
              <ol className="divide-y divide-gray-200 dark:divide-gray-700 border-y border-gray-200 dark:border-gray-700">
                {current && (
                  <li className="py-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="inline-block rounded bg-emerald-700 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-white">
                      Aktuell
                    </span>
                    <Link href={currentPath} aria-current={outdated ? undefined : 'page'} className={linkClass}>
                      Aktuelle Fassung
                    </Link>
                    {!outdated && <span className="text-sm text-gray-600 dark:text-gray-400">(wird hier angezeigt)</span>}
                  </li>
                )}
                {revisions.map((r) => (
                  <li key={r.id} className="py-3">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="inline-block rounded bg-rose-700 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-white">
                        Veraltet
                      </span>
                      <Link
                        href={revisionPath(jurSlug, year, variant, r.revision_date)}
                        aria-current={r.id === doc.id ? 'page' : undefined}
                        className={linkClass}
                      >
                        Fassung vom {formatRevisionDate(r.revision_date)}
                      </Link>
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        {r.num_pages} Seiten{r.id === doc.id && ' (wird hier angezeigt)'}
                      </span>
                    </div>
                    {r.revision_note && (
                      <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">{r.revision_note}</p>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3 mb-8">
            <a
              href={doc.file_url}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 text-white rounded-lg font-medium hover:bg-blue-800 transition-colors"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                />
              </svg>
              PDF herunterladen
            </a>
            {!outdated && (
              <>
                <a
                  href={`/text-export/${exportKey}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg font-medium text-gray-700 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500 transition-colors"
                >
                  Als Text
                </a>
                <a
                  href={apiPath}
                  className="inline-flex items-center gap-2 px-5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg font-medium text-gray-700 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500 transition-colors"
                >
                  JSON-API
                </a>
              </>
            )}
          </div>

          {/* Legal Note */}
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-4 max-w-3xl">
            <p className="text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
              <strong className="font-semibold">Hinweis:</strong> Der Verfassungsschutz ist keine
              neutrale Instanz. Die Informationen in den Berichten sollten nicht ungepr&uuml;ft als
              Wahrheit angenommen werden.
            </p>
          </div>
        </div>
      </section>

      {outdated && current && (
        <div className="max-w-6xl mx-auto px-6">
          <RevisionChanges comparison={comparison} currentPath={currentPath} />
        </div>
      )}

      {/* Page Images */}
      <section className="pb-16">
        <div className="max-w-6xl mx-auto px-6">
          {pages.map((page) => (
            <div key={page.id} id={String(page.page_number)} className="max-w-3xl mx-auto mb-8 scroll-mt-20">
              <div className="text-sm text-gray-600 dark:text-gray-400 font-mono mb-2">
                Seite {page.page_number}
              </div>
              <PageImage
                src={page.file_url}
                alt={`Seite ${page.page_number} des ${doc.title} ${doc.jurisdiction}`}
                className="w-full rounded-lg border border-gray-200 dark:border-gray-700"
              />
            </div>
          ))}

          {pages.length > 0 && (
            <p className="text-sm text-gray-600 dark:text-gray-400 text-center mb-16">
              Alle {doc.num_pages} Seiten werden beim Scrollen geladen.
            </p>
          )}
        </div>
      </section>

      {/* Related Reports */}
      {relatedYears.length > 0 && (
        <section className="pb-20">
          <div className="max-w-3xl mx-auto px-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-4">
              Weitere Berichte: {jurisdiction}
            </h2>
            <div className="flex flex-wrap gap-2">
              {relatedYears.map((y) => (
                <Link
                  key={y}
                  href={`/${jurSlug}/${y}`}
                  className="inline-block px-4 py-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-full hover:bg-blue-100 dark:hover:bg-blue-950/60 transition-colors"
                >
                  {y}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
