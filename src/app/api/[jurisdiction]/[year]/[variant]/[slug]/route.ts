import { NextResponse } from 'next/server'
import { variantFromParams } from '@/lib/revision-page'
import { documentJson } from '@/lib/document-json'

interface Params {
  jurisdiction: string
  year: string
  variant: string
  slug: string
}

/** JSON of a publication, e.g. /api/bund/2023/broschuere/reichsbuerger. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<Params> }
) {
  const { jurisdiction, year, variant, slug } = await params
  const publication = variantFromParams({ variant, slug })
  if (!publication) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return documentJson(jurisdiction, year, publication)
}
