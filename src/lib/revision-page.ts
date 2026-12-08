import type { Metadata } from 'next'
import { getDocument, type Document } from '@/lib/queries/documents'
import { slugToJurisdiction } from '@/lib/jurisdictions'
import { formatRevisionDate, parseRevisionDate, parseVariant, variantLabel } from '@/lib/variants'

/** The earlier state behind /<jurisdiction>/<year>[/<variant>]/stand/<date>; null if unknown. */
export async function loadRevision(params: { jurisdiction: string; year: string; variant?: string; date: string }) {
  const year = parseInt(params.year, 10)
  const day = parseRevisionDate(params.date)
  const variant = params.variant === undefined ? undefined : parseVariant(params.variant)
  if (isNaN(year) || !day || variant === null) return null
  return getDocument(slugToJurisdiction(params.jurisdiction), year, variant, day)
}

export function revisionMetadata(doc: Document | null): Metadata {
  if (!doc?.revision_date) return {}
  const edition = variantLabel({ documentType: doc.document_type, language: doc.language })
  const name = `Verfassungsschutzbericht ${doc.jurisdiction} ${doc.year}${edition ? ` (${edition})` : ''}`
  return {
    title: `${name}, veraltete Fassung vom ${formatRevisionDate(doc.revision_date)} -- Verfassungsschutzberichte.de`,
    description: `Frühere, inzwischen ersetzte Fassung des ${name}.`,
    robots: { index: false, follow: false },
  }
}
