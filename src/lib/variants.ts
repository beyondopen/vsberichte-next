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

/** Path of a document's viewer page, e.g. "/bund/2023" or "/bund/2023/kurzfassung". */
export function documentPath(jurisdictionSlug: string, year: number, variant: Variant): string {
  const suffix = variantSlug(variant)
  return `/${jurisdictionSlug}/${year}${suffix ? `/${suffix}` : ''}`
}
