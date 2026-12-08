import { documentJson } from '@/lib/document-json'

interface Params {
  jurisdiction: string
  year: string
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<Params> }
) {
  const { jurisdiction, year } = await params
  return documentJson(jurisdiction, year)
}
