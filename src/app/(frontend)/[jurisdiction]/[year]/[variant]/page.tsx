import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { loadDocument } from '@/lib/revision-page'
import { variantLabel } from '@/lib/variants'
import ReportView from '@/components/ReportView'

export const revalidate = 86400

interface Params {
  jurisdiction: string
  year: string
  variant: string
}

async function load(params: Promise<Params>) {
  return loadDocument(await params)
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const doc = await load(params)
  if (!doc) return {}
  const edition = variantLabel({ documentType: doc.document_type, language: doc.language })
  return {
    title: `Verfassungsschutzbericht ${doc.jurisdiction} ${doc.year} (${edition}) -- Verfassungsschutzberichte.de`,
    description: `${edition} des Verfassungsschutzberichts ${doc.year} von ${doc.jurisdiction}: durchsuchbar, mit Seitenbildern und als PDF herunterladbar.`,
    robots: { index: false, follow: false },
  }
}

export default async function VariantPage({ params }: { params: Promise<Params> }) {
  const doc = await load(params)
  if (!doc) notFound()
  return <ReportView doc={doc} />
}
