import type { Metadata } from 'next'
import { getDocument, type Document } from '@/lib/queries/documents'
import { slugToJurisdiction } from '@/lib/jurisdictions'
import {
  formatRevisionDate,
  isPublicationType,
  parsePublicationSlug,
  parseRevisionDate,
  parseVariant,
  variantLabel,
  type Variant,
} from '@/lib/variants'

/** Variant of a URL: undefined for the main report, null if the segments name no document. */
export function variantFromParams(params: { variant?: string; slug?: string }): Variant | undefined | null {
  if (params.variant === undefined) return undefined
  const variant = parseVariant(params.variant)
  if (!variant) return null
  const publication = isPublicationType(variant.documentType)
  if (params.slug === undefined) return publication ? null : variant
  const slug = parsePublicationSlug(params.slug)
  return publication && slug ? { ...variant, slug } : null
}

/** The current document behind /<jurisdiction>/<year>/<variant>[/<slug>]; null if unknown. */
export async function loadDocument(params: { jurisdiction: string; year: string; variant?: string; slug?: string }) {
  const year = parseInt(params.year, 10)
  const variant = variantFromParams(params)
  if (isNaN(year) || variant === null) return null
  return getDocument(slugToJurisdiction(params.jurisdiction), year, variant)
}

/** The earlier state behind …/stand/<date>; null if unknown. */
export async function loadRevision(params: { jurisdiction: string; year: string; variant?: string; slug?: string; date: string }) {
  const year = parseInt(params.year, 10)
  const day = parseRevisionDate(params.date)
  const variant = variantFromParams(params)
  if (isNaN(year) || !day || variant === null) return null
  return getDocument(slugToJurisdiction(params.jurisdiction), year, variant, day)
}

export function revisionMetadata(doc: Document | null): Metadata {
  if (!doc?.revision_date) return {}
  const edition = variantLabel({ documentType: doc.document_type, language: doc.language })
  const name = doc.slug ? doc.title : `Verfassungsschutzbericht ${doc.jurisdiction} ${doc.year}${edition ? ` (${edition})` : ''}`
  return {
    title: `${name}, veraltete Fassung vom ${formatRevisionDate(doc.revision_date)} -- Verfassungsschutzberichte.de`,
    description: `Frühere, inzwischen ersetzte Fassung: ${name}.`,
    robots: { index: false, follow: false },
  }
}
