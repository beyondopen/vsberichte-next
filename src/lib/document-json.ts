import { NextResponse } from 'next/server'
import { getDocument, getDocumentPages, getRevisions } from '@/lib/queries/documents'
import { slugToJurisdiction } from '@/lib/jurisdictions'
import type { Variant } from '@/lib/variants'

/** JSON of one document with the text of every page; shared by the report, variant and publication routes. */
export async function documentJson(slug: string, yearStr: string, variant?: Variant) {
  const jurisdiction = slugToJurisdiction(slug)
  const year = parseInt(yearStr, 10)

  if (isNaN(year)) {
    return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
  }

  const doc = await getDocument(jurisdiction, year, variant)
  if (!doc) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const [pages, revisions] = await Promise.all([getDocumentPages(doc.id), getRevisions(jurisdiction, year, variant)])

  return NextResponse.json({
    year: doc.year,
    title: doc.title,
    jurisdiction: doc.jurisdiction,
    document_type: doc.document_type,
    language: doc.language,
    slug: doc.slug,
    file_url: `https://verfassungsschutzberichte.de${doc.file_url}`,
    num_pages: doc.num_pages,
    pages: pages.map(p => p.content),
    revisions: revisions.map(r => ({
      date: r.revision_date,
      note: r.revision_note,
      source_url: r.source_url,
      sources: r.sources,
      file_url: `https://verfassungsschutzberichte.de${r.file_url}`,
      num_pages: r.num_pages,
    })),
  })
}
