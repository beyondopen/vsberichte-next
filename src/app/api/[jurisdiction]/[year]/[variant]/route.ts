import { NextResponse } from 'next/server'
import { parseVariant } from '@/lib/variants'
import { documentJson } from '@/lib/document-json'

interface Params {
  jurisdiction: string
  year: string
  variant: string
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<Params> }
) {
  const { jurisdiction, year, variant: variantStr } = await params
  const variant = parseVariant(variantStr)
  if (!variant) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return documentJson(jurisdiction, year, variant)
}
