import { NextRequest, NextResponse } from 'next/server'
import { getDocument, getDocumentPages } from '@/lib/queries/documents'
import { slugToJurisdiction } from '@/lib/jurisdictions'
import { parseDocumentKey } from '@/lib/variants'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params

  // "bund-2023", "bund-2023-kurzfassung" or "bund-2023-broschuere--reichsbuerger"
  const key = parseDocumentKey(slug)
  if (!key) {
    return new NextResponse(null, { status: 404 })
  }

  const jurisdiction = slugToJurisdiction(key.jurisdictionSlug)
  const { year, variant } = key

  try {
    const doc = await getDocument(jurisdiction, year, variant)
    if (!doc) {
      return new NextResponse(null, { status: 404 })
    }

    const pages = await getDocumentPages(doc.id)
    const text = pages.map(p => p.content).join('\n\n\n')

    return new NextResponse(text, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    })
  } catch {
    return new NextResponse(null, { status: 500 })
  }
}
