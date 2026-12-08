import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getDocument } from '@/lib/queries/documents'
import { slugToJurisdiction } from '@/lib/jurisdictions'
import { parseVariant, variantLabel } from '@/lib/variants'
import ReportView from '@/components/ReportView'

export const revalidate = 86400

interface Params {
  jurisdiction: string
  year: string
  variant: string
}

async function load(params: Promise<Params>) {
  const { jurisdiction: slug, year: yearStr, variant: variantStr } = await params
  const year = parseInt(yearStr, 10)
  const variant = parseVariant(variantStr)
  if (isNaN(year) || !variant) return null
  return getDocument(slugToJurisdiction(slug), year, variant)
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
