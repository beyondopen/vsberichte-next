import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getDocument } from '@/lib/queries/documents'
import { slugToJurisdiction } from '@/lib/jurisdictions'
import ReportView from '@/components/ReportView'

export const revalidate = 86400

interface Params {
  jurisdiction: string
  year: string
}

async function load(params: Promise<Params>) {
  const { jurisdiction: slug, year: yearStr } = await params
  const year = parseInt(yearStr, 10)
  if (isNaN(year)) return null
  return getDocument(slugToJurisdiction(slug), year)
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const doc = await load(params)
  if (!doc) return {}
  return {
    title: `Verfassungsschutzbericht ${doc.jurisdiction} ${doc.year} -- Verfassungsschutzberichte.de`,
    description: `Verfassungsschutzbericht ${doc.year} von ${doc.jurisdiction}: durchsuchbar, mit Seitenbildern und als PDF herunterladbar.`,
    robots: { index: false, follow: false },
  }
}

export default async function DocumentPage({ params }: { params: Promise<Params> }) {
  const doc = await load(params)
  if (!doc) notFound()
  return <ReportView doc={doc} />
}
