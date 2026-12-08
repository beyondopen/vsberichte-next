import { NextResponse } from 'next/server'
import { getIndex } from '@/lib/queries/documents'

export async function GET() {
  // Annual reports only: one entry per year, as the Flask API had
  const { index, total } = await getIndex('jahresbericht')
  const reports = index.map(item => ({
    jurisdiction: item.jurisdiction,
    years: item.years,
    jurisdiction_escaped: encodeURIComponent(item.jurisdiction.toLowerCase()),
  }))
  return NextResponse.json({ reports, total })
}
