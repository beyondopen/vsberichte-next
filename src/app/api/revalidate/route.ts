import { revalidatePath, revalidateTag } from 'next/cache'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Invalidate all corpus-derived caches (homepage counts, /berichte index,
 * trend/mention charts, sitemap) and every rendered page, so a report
 * replaced under its old name never shows its earlier state as current.
 * Called by the Payload job handler after a
 * document finishes processing; can also be triggered manually after bulk
 * imports:
 *
 *   curl -X POST -H "x-revalidate-secret: $PAYLOAD_SECRET" \
 *     https://vsb-next.app.jfilter.de/api/revalidate
 */
export async function POST(request: NextRequest) {
  const secret = request.headers.get('x-revalidate-secret')
  if (!process.env.PAYLOAD_SECRET || secret !== process.env.PAYLOAD_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // expire: 0 so the next request already sees the new document
  revalidateTag('corpus', { expire: 0 })
  revalidatePath('/', 'layout')
  return NextResponse.json({ revalidated: true })
}
