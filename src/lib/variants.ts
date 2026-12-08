import { documentTypeLabels } from '@/lib/report-info'

/** Language of the main reports; documents in other languages are translations. */
export const PRIMARY_LANGUAGE = 'de'
export const MAIN_DOCUMENT_TYPE = 'jahresbericht'

/**
 * SQL condition (table alias `d`) for the current state of annual reports and their
 * variants: no publications (slug), no earlier states (revision_date).
 */
export const CURRENT_REPORT_SQL = `d.slug = '' AND d.revision_date IS NULL`

/**
 * SQL condition (table alias `d`) for main reports: the current German Jahresbericht,
 * one per jurisdiction and year. Every count and trend is based on these alone.
 */
export const MAIN_REPORT_SQL = `d.document_type = '${MAIN_DOCUMENT_TYPE}' AND d.language = '${PRIMARY_LANGUAGE}' AND ${CURRENT_REPORT_SQL}`

export interface Variant {
  documentType: string
  language: string
  /** Short name of a publication, e.g. "reichsbuerger"; absent or '' for reports and their variants. */
  slug?: string
}

/** Document types that are publications: each carries a slug and lives outside the annual reports. */
export const PUBLICATION_TYPES = ['lagebild', 'broschuere', 'kompendium', 'flyer']

export function isPublicationType(documentType: string): boolean {
  return PUBLICATION_TYPES.includes(documentType)
}

const PUBLICATION_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** A valid publication slug, or null; "stand" is taken by the earlier-state route. */
export function parsePublicationSlug(value: string): string | null {
  return PUBLICATION_SLUG.test(value) && value !== 'stand' ? value : null
}

const LANGUAGE_CODE = /^[a-z]{2}$/

/** URL segment of a document next to its year: '' for the main report, else e.g. "kurzfassung", "en", "kurzfassung-en". */
export function variantSlug({ documentType, language }: Variant): string {
  const parts: string[] = []
  if (documentType !== MAIN_DOCUMENT_TYPE) parts.push(documentType)
  if (language !== PRIMARY_LANGUAGE) parts.push(language)
  return parts.join('-')
}

/** Inverse of variantSlug; null for anything that is not a valid variant segment. */
export function parseVariant(slug: string): Variant | null {
  const parts = slug.split('-')
  let documentType = MAIN_DOCUMENT_TYPE
  let language = PRIMARY_LANGUAGE
  if (Object.hasOwn(documentTypeLabels, parts[0]) && parts[0] !== MAIN_DOCUMENT_TYPE) documentType = parts.shift()!
  if (parts.length === 1 && LANGUAGE_CODE.test(parts[0]) && parts[0] !== PRIMARY_LANGUAGE) language = parts.shift()!
  if (parts.length > 0) return null
  const variant = { documentType, language }
  return variantSlug(variant) === '' ? null : variant
}

/** German name of a language code ("en" -> "Englisch"); the code itself if unknown. */
export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(['de'], { type: 'language' }).of(code) ?? code
  } catch {
    return code
  }
}

/** Short German label of a variant, e.g. "Kurzfassung (Englisch)"; '' for the main report. */
export function variantLabel(variant: Variant): string {
  const type = variant.documentType === MAIN_DOCUMENT_TYPE ? '' : (documentTypeLabels[variant.documentType] ?? variant.documentType)
  const language = variant.language === PRIMARY_LANGUAGE ? '' : languageName(variant.language)
  if (type && language) return `${type} (${language})`
  return type || language
}

const REVISION_DAY = /^\d{4}-\d{2}-\d{2}$/

/** A valid YYYY-MM-DD day, or null. */
export function parseRevisionDate(value: string): string | null {
  if (!REVISION_DAY.test(value)) return null
  const date = new Date(`${value}T00:00:00Z`)
  return !isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null
}

/** German date of a YYYY-MM-DD day, e.g. "30.06.2019". */
export function formatRevisionDate(day: string): string {
  const [y, m, d] = day.split('-')
  return `${d}.${m}.${y}`
}

/** Path of an earlier state, e.g. "/sachsen/2018/stand/2019-06-30". */
export function revisionPath(jurisdictionSlug: string, year: number, variant: Variant, day: string): string {
  return `${documentPath(jurisdictionSlug, year, variant)}/stand/${day}`
}

/** Path of a document's viewer page, e.g. "/bund/2023", "/bund/2023/kurzfassung" or "/bund/2023/broschuere/reichsbuerger". */
export function documentPath(jurisdictionSlug: string, year: number, variant: Variant): string {
  const parts = [jurisdictionSlug, String(year), variantSlug(variant), variant.slug ?? '']
  return `/${parts.filter(Boolean).join('/')}`
}

/** Key of a document in text exports, e.g. "bund-2023-kurzfassung" or "bund-2023-broschuere--reichsbuerger". */
export function documentKey(jurisdictionSlug: string, year: number, variant: Variant): string {
  const key = [jurisdictionSlug, year, variantSlug(variant)].filter(Boolean).join('-')
  return variant.slug ? `${key}--${variant.slug}` : key
}

/** Inverse of documentKey; null for anything that does not name a document. */
export function parseDocumentKey(key: string): { jurisdictionSlug: string; year: number; variant?: Variant } | null {
  const m = key.match(/^(.+?)-(\d{4})(?:-([a-z-]+?))?(?:--([a-z0-9-]+))?$/)
  if (!m) return null
  const variant = m[3] ? parseVariant(m[3]) : undefined
  if (variant === null) return null
  const slug = m[4] === undefined ? '' : parsePublicationSlug(m[4])
  if (slug === null) return null
  if (slug !== '' && !(variant && isPublicationType(variant.documentType))) return null
  if (variant && isPublicationType(variant.documentType) && slug === '') return null
  return { jurisdictionSlug: m[1], year: parseInt(m[2], 10), variant: variant && slug ? { ...variant, slug } : variant }
}
