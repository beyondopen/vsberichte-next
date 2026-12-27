import { describe, it, expect } from 'vitest'
import './setup'
import pool from '@/lib/db'
import {
  getIndex,
  getDocument,
  getDocumentPages,
  getMainReportPageCount,
  getCoverImages,
  getWordCount,
  getFilteredDocuments,
  getRelatedYears,
  getLanguages,
} from '@/lib/queries/documents'

describe('documents queries (integration)', () => {
  it('keeps archive years, page totals and covers within the report grid cutoff', async () => {
    // At the end of 2023 the 2022 report fits, but the 2023 reports do not.
    const { index, total } = await getIndex('jahresbericht', 2022)
    expect(index.find(j => j.jurisdiction === 'Bund')?.years).toEqual([2022])
    expect(total).toBe(3)
    const { rows } = await pool.query<{ pages: string }>(
      `SELECT SUM(num_pages) AS pages FROM document
       WHERE year <= 2022 AND document_type = 'jahresbericht' AND language = 'de'
         AND slug = '' AND revision_date IS NULL`
    )
    expect(await getMainReportPageCount(2022)).toBe(Number(rows[0].pages))
    expect((await getCoverImages(100, 2022)).map(c => c.year).sort()).toEqual([2020, 2021, 2022])
    expect((await getIndex('jahresbericht')).total).toBeGreaterThan(total)
  })

  it('getMainReportPageCount sums the pages of main reports only', async () => {
    const { rows } = await pool.query<{ main: string; all: string }>(
      `SELECT SUM(num_pages) FILTER (WHERE document_type = 'jahresbericht' AND language = 'de') AS main,
              SUM(num_pages) AS all FROM document`
    )
    expect(Number(rows[0].all)).toBeGreaterThan(Number(rows[0].main))
    expect(await getMainReportPageCount()).toBe(Number(rows[0].main))
  })

  it('getCoverImages returns title pages of main reports only, in a stable order', async () => {
    const covers = await getCoverImages(100)
    const { rows } = await pool.query<{ n: string }>(
      `SELECT COUNT(*) AS n FROM document d JOIN document_page p ON p.document_id = d.id AND p.page_number = 1
       WHERE d.document_type = 'jahresbericht' AND d.language = 'de'`
    )
    expect(covers.length).toBe(Math.min(100, Number(rows[0].n)))
    for (const c of covers) expect(c.file_url).toMatch(/_0\.(jpg|png)$/)
    expect(covers.some((c) => /kurzfassung|_en_/.test(c.file_url))).toBe(false)
    expect(await getCoverImages(100)).toEqual(covers)
    expect(await getCoverImages(2)).toEqual(covers.slice(0, 2))
  })

  it('getIndex returns jurisdictions with years', async () => {
    const { index, total } = await getIndex()
    expect(total).toBeGreaterThanOrEqual(5)
    expect(index.length).toBeGreaterThan(0)

    const bund = index.find(j => j.jurisdiction === 'Bund')
    expect(bund).toBeDefined()
    // Bund has 2022 and 2023 jahresberichte plus kurzfassung and english
    expect(bund!.years.length).toBeGreaterThanOrEqual(2)
  })

  it('getIndex filters by document type', async () => {
    const { total: jahrTotal } = await getIndex('jahresbericht')
    const { total: kurzTotal } = await getIndex('kurzfassung')
    expect(jahrTotal).toBeGreaterThan(kurzTotal)
  })

  it('getDocument returns the annual report when a year has several documents', async () => {
    const doc = await getDocument('Bund', 2023)
    expect(doc?.document_type).toBe('jahresbericht')
    expect(doc?.num_pages).toBeGreaterThan(0)
  })

  it('getDocument prefers the annual report even if another type was ingested first', async () => {
    const year = 1801
    await pool.query(
      `INSERT INTO document (year, jurisdiction, title, file_url, num_pages, document_type)
       VALUES ($1, 'Bund', 'Kurzfassung', '/pdfs/order-test-kurz.pdf', 1, 'kurzfassung'),
              ($1, 'Bund', 'Jahresbericht', '/pdfs/order-test-jb.pdf', 1, 'jahresbericht')`,
      [year]
    )
    try {
      expect((await getDocument('Bund', year))?.document_type).toBe('jahresbericht')
    } finally {
      await pool.query('DELETE FROM document WHERE year = $1', [year])
    }
  })

  it('filters by language and lists the languages of the corpus', async () => {
    expect(await getLanguages()).toEqual(['de', 'en'])
    const english = await getFilteredDocuments({ language: 'en' })
    expect(english.map((d) => d.file_url)).toEqual(['/pdfs/vsbericht-bfv-seed-2023_en.pdf'])
    const german = await getFilteredDocuments({ language: 'de' })
    expect(german.length).toBeGreaterThan(0)
    expect(german.every((d) => d.language === 'de')).toBe(true)
  })

  it('getDocument returns null for nonexistent document', async () => {
    const doc = await getDocument('Bund', 1800)
    expect(doc).toBeNull()
  })

  it('getDocumentPages returns pages', async () => {
    const doc = await getDocument('Bund', 2023)
    expect(doc).not.toBeNull()
    if (doc) {
      const pages = await getDocumentPages(doc.id)
      expect(pages.length).toBe(doc.num_pages)
      expect(pages[0].page_number).toBe(1)
      expect(pages[0].content.length).toBeGreaterThan(0)
    }
  })

  it('getWordCount returns positive count for seeded document', async () => {
    const doc = await getDocument('Bund', 2023)
    expect(doc).not.toBeNull()
    if (doc) {
      const wc = await getWordCount(doc.id)
      expect(wc).toBeGreaterThan(0)
    }
  })

  it('getFilteredDocuments filters by type', async () => {
    const kurzfassungen = await getFilteredDocuments({ documentType: 'kurzfassung' })
    expect(kurzfassungen.length).toBeGreaterThanOrEqual(1)
    for (const doc of kurzfassungen) {
      expect(doc.document_type).toBe('kurzfassung')
    }
  })

  it('getFilteredDocuments filters by jurisdiction', async () => {
    const bayern = await getFilteredDocuments({ jurisdictions: ['Bayern'] })
    expect(bayern.length).toBeGreaterThanOrEqual(1)
    for (const doc of bayern) {
      expect(doc.jurisdiction).toBe('Bayern')
    }
  })

  it('getFilteredDocuments filters by multiple jurisdictions', async () => {
    const docs = await getFilteredDocuments({ jurisdictions: ['Bayern', 'Bund'] })
    expect(docs.length).toBeGreaterThanOrEqual(1)
    for (const doc of docs) {
      expect(['Bayern', 'Bund']).toContain(doc.jurisdiction)
    }
  })

  it('getFilteredDocuments filters by year range', async () => {
    const docs = await getFilteredDocuments({ minYear: 2022, maxYear: 2023 })
    for (const doc of docs) {
      expect(doc.year).toBeGreaterThanOrEqual(2022)
      expect(doc.year).toBeLessThanOrEqual(2023)
    }
    expect(docs.length).toBeGreaterThanOrEqual(1)
  })

  it('getFilteredDocuments with "alle" type returns all documents', async () => {
    const allDocs = await getFilteredDocuments({ documentType: 'alle' })
    const unfiltered = await getFilteredDocuments({})
    expect(allDocs.length).toBe(unfiltered.length)
  })

  it('getRelatedYears returns other years for same jurisdiction', async () => {
    // Bund has 2022 and 2023 seed data
    const years = await getRelatedYears('Bund', 2023)
    expect(years).toContain(2022)
    expect(years).not.toContain(2023) // excludes the given year
  })
})
