import { NextRequest, NextResponse } from 'next/server'
import { getDocument, getDocumentPages } from '@/lib/queries/documents'
import { slugToJurisdiction } from '@/lib/jurisdictions'
import { parseVariant } from '@/lib/variants'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params

  // "bund-2023" for the main report, "bund-2023-kurzfassung" for a variant
  const match = slug.match(/^(.+?)-(\d{4})(?:-(.+))?$/)
  const variant = match?.[3] ? parseVariant(match[3]) : undefined
  if (!match || variant === null) {
    return new NextResponse(null, { status: 404 })
  }

  const jurisdiction = slugToJurisdiction(match[1])
  const year = parseInt(match[2])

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
