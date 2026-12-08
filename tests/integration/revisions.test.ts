import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import './setup'
import pool from '@/lib/db'
import {
  getDocument,
  getEditions,
  getFilteredDocuments,
  getIndex,
  getMainReportPageCount,
  getPublicationFacets,
  getPublications,
  getRevisions,
} from '@/lib/queries/documents'
import { getMentions } from '@/lib/queries/mentions'
import { getTermStats } from '@/lib/queries/stats'
import { searchDocumentPages } from '@/lib/queries/search'

const PROBE = 'revisionsprobewort'
const files = ['/pdfs/test-bund-2023--stand-2023-06-01.pdf', '/pdfs/test-bund-2023-broschuere-probe.pdf']
let baseline: {
  pages: number
  nsu: Awaited<ReturnType<typeof getTermStats>>
  mentions: Awaited<ReturnType<typeof getMentions>>
}

async function insertDocument(fileUrl: string, extra: { slug?: string; revisionDate?: string; type?: string }) {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO document (year, title, jurisdiction, file_url, num_pages, document_type, language, slug, revision_date)
     VALUES (2023, 'Probe', 'Bund', $1, 1, $2, 'de', $3, $4) RETURNING id`,
    [fileUrl, extra.type ?? 'jahresbericht', extra.slug ?? '', extra.revisionDate ?? null]
  )
  const id = rows[0].id
  await pool.query(
    `INSERT INTO document_page (document_id, page_number, content, file_url) VALUES ($1, 1, $2, $3)`,
    [id, `Seite mit dem Wort ${PROBE} und NSU`, `${fileUrl}-page-1`]
  )
  await pool.query(`INSERT INTO token_count (document_id, token, count) VALUES ($1, 'nsu', 100000), ($1, $2, 1)`, [id, PROBE])
}

async function cleanup() {
  const ids = `SELECT id FROM document WHERE file_url = ANY($1::text[])`
  await pool.query(`DELETE FROM token_count WHERE document_id IN (${ids})`, [files])
  await pool.query(`DELETE FROM document_page WHERE document_id IN (${ids})`, [files])
  await pool.query(`DELETE FROM document WHERE file_url = ANY($1::text[])`, [files])
}

// Seed: Bund 2023 holds a Jahresbericht, a Kurzfassung and an English translation.
describe('publications and earlier states (integration)', () => {
  beforeAll(async () => {
    await cleanup()
    baseline = {
      pages: await getMainReportPageCount(),
      nsu: await getTermStats('NSU'),
      mentions: await getMentions(PROBE),
    }
    await insertDocument(files[0], { revisionDate: '2023-06-01' })
    await insertDocument(files[1], { type: 'broschuere', slug: 'probe' })
  })

  afterAll(cleanup)

  it('keeps resolving the current main report and its variants', async () => {
    expect((await getDocument('Bund', 2023))?.file_url).toBe('/pdfs/vsbericht-bfv-seed-2023.pdf')
    expect((await getEditions('Bund', 2023)).map((e) => e.file_url)).not.toEqual(expect.arrayContaining([files[0]]))
    expect((await getEditions('Bund', 2023)).length).toBe(3)
    expect((await getFilteredDocuments()).some((d) => files.includes(d.file_url))).toBe(false)
  })

  it('leaves the report grid, figures and analysis unchanged', async () => {
    const { index } = await getIndex('jahresbericht')
    expect(index.find((j) => j.jurisdiction === 'Bund')!.years).toEqual([2023, 2022])
    expect(await getMainReportPageCount()).toBe(baseline.pages)
    expect(await getTermStats('NSU')).toEqual(baseline.nsu)
    expect(await getMentions(PROBE)).toEqual(baseline.mentions)
  })

  it('does not find earlier states or publications in the default search', async () => {
    expect((await searchDocumentPages(PROBE)).total).toBe(0)
  })

  it('resolves earlier states by day and lists them with the report', async () => {
    const revision = await getDocument('Bund', 2023, undefined, '2023-06-01')
    expect(revision?.file_url).toBe(files[0])
    expect(revision?.revision_date).toBe('2023-06-01')
    expect(await getDocument('Bund', 2023, undefined, '2023-06-02')).toBeNull()
    expect((await getDocument('Bund', 2023))?.revision_date).toBeNull()
    const revisions = await getRevisions('Bund', 2023)
    expect(revisions.map((r) => [r.file_url, r.revision_date])).toEqual([[files[0], '2023-06-01']])
    expect(await getRevisions('Bund', 2023, { documentType: 'kurzfassung', language: 'de' })).toEqual([])
  })

  it('resolves and lists publications by slug, apart from the reports', async () => {
    const brochure = { documentType: 'broschuere', language: 'de', slug: 'probe' }
    expect((await getDocument('Bund', 2023, brochure))?.file_url).toBe(files[1])
    expect(await getDocument('Bund', 2023, { ...brochure, slug: 'andere' })).toBeNull()
    expect(await getDocument('Bund', 2023, { documentType: 'broschuere', language: 'de' })).toBeNull()
    expect((await getPublications()).map((p) => p.file_url)).toEqual([files[1]])
    expect(await getPublications({ documentType: 'flyer' })).toEqual([])
    expect(await getPublications({ jurisdictions: ['Berlin'] })).toEqual([])
    expect((await getPublications({ jurisdictions: ['Berlin', 'Bund'] })).length).toBe(1)
    expect(await getPublications({ minYear: 2024 })).toEqual([])
    expect(await getPublications({ maxYear: 2022 })).toEqual([])
    expect(await getPublications({ language: 'en' })).toEqual([])
    expect((await getPublications({ minYear: 2023, maxYear: 2023, language: 'de' })).length).toBe(1)
    expect(await getPublicationFacets()).toEqual({ jurisdictions: ['Bund'], documentTypes: ['broschuere'], languages: ['de'] })
  })

  it('finds publications and earlier states only when asked to', async () => {
    const publications = await searchDocumentPages(PROBE, { includePublications: true })
    expect(publications.results.map((r) => [r.slug, r.revision_date])).toEqual([['probe', null]])
    const earlier = await searchDocumentPages(PROBE, { includeEarlierStates: true })
    expect(earlier.results.map((r) => [r.slug, r.revision_date])).toEqual([['', '2023-06-01']])
    const both = await searchDocumentPages(PROBE, { includePublications: true, includeEarlierStates: true })
    expect(both.total).toBe(2)
  })

  it('allows one current state and one earlier state per date', async () => {
    const duplicateCurrent = pool.query(
      `INSERT INTO document (year, jurisdiction, file_url, document_type, language) VALUES (2023, 'Bund', '/pdfs/x.pdf', 'jahresbericht', 'de')`
    )
    await expect(duplicateCurrent).rejects.toThrow(/document_edition_key/)
    const duplicateRevision = pool.query(
      `INSERT INTO document (year, jurisdiction, file_url, document_type, language, revision_date)
       VALUES (2023, 'Bund', '/pdfs/y.pdf', 'jahresbericht', 'de', '2023-06-01')`
    )
    await expect(duplicateRevision).rejects.toThrow(/document_edition_key/)
  })
})
