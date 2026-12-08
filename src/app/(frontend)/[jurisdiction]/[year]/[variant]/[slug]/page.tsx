import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { loadDocument } from '@/lib/revision-page'
import { documentTypeLabels } from '@/lib/report-info'
import ReportView from '@/components/ReportView'

export const revalidate = 86400

interface Params {
  jurisdiction: string
  year: string
  variant: string
  slug: string
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const doc = await loadDocument(await params)
  if (!doc) return {}
  const type = documentTypeLabels[doc.document_type] ?? doc.document_type
  return {
    title: `${doc.title} (${type}, ${doc.jurisdiction} ${doc.year}) -- Verfassungsschutzberichte.de`,
    description: `${type} von ${doc.jurisdiction} aus dem Jahr ${doc.year}: durchsuchbar, mit Seitenbildern und als PDF herunterladbar.`,
    robots: { index: false, follow: false },
  }
}

export default async function PublicationPage({ params }: { params: Promise<Params> }) {
  const doc = await loadDocument(await params)
  if (!doc) notFound()
  return <ReportView doc={doc} />
}
