import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { loadRevision, revisionMetadata } from '@/lib/revision-page'
import ReportView from '@/components/ReportView'

export const revalidate = 86400

interface Params {
  jurisdiction: string
  year: string
  variant: string
  slug: string
  date: string
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  return revisionMetadata(await loadRevision(await params))
}

export default async function PublicationRevisionPage({ params }: { params: Promise<Params> }) {
  const doc = await loadRevision(await params)
  if (!doc) notFound()
  return <ReportView doc={doc} />
}
