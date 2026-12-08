import { describe, it, expect } from 'vitest'
import './setup'
import pool from '@/lib/db'
import { getDocument, getEditions, getIndex, getRelatedYears } from '@/lib/queries/documents'
import { getMentions } from '@/lib/queries/mentions'
import { getTermStats } from '@/lib/queries/stats'
import { searchDocumentPages } from '@/lib/queries/search'

// Seed: Bund 2023 exists as Jahresbericht, as Kurzfassung and in English.
describe('report variants (integration)', () => {
  it('resolves the main report and each variant separately', async () => {
    const main = await getDocument('Bund', 2023)
    const short = await getDocument('Bund', 2023, { documentType: 'kurzfassung', language: 'de' })
    const english = await getDocument('Bund', 2023, { documentType: 'jahresbericht', language: 'en' })
    expect(main?.file_url).toBe('/pdfs/vsbericht-bfv-seed-2023.pdf')
    expect(short?.file_url).toBe('/pdfs/vsbericht-bfv-seed-2023-kurzfassung.pdf')
    expect(english?.file_url).toBe('/pdfs/vsbericht-bfv-seed-2023_en.pdf')
    expect(await getDocument('Bund', 2023, { documentType: 'kurzfassung', language: 'en' })).toBeNull()
  })

  it('lists the editions of a year with the main report first', async () => {
    const editions = await getEditions('Bund', 2023)
    expect(editions.map((e) => [e.document_type, e.language])).toEqual([
      ['jahresbericht', 'de'],
      ['jahresbericht', 'en'],
      ['kurzfassung', 'de'],
    ])
  })

  it('keeps translations out of the Jahresbericht grid and the year navigation', async () => {
    const { index } = await getIndex('jahresbericht')
    expect(index.find((j) => j.jurisdiction === 'Bund')!.years).toEqual([2023, 2022])
    expect(await getRelatedYears('Bund', 2022)).toEqual([2023])
  })

  it('finds variants in the search but counts only main reports in the analysis', async () => {
    const search = await searchDocumentPages('Kurzfassung')
    expect(search.results.some((r) => r.document_type === 'kurzfassung')).toBe(true)
    expect((await searchDocumentPages('Annual')).results[0]?.language).toBe('en')

    const mentions = await getMentions('Kurzfassung')
    expect(mentions.Bund[2023]).toBe(0)
    const [, stats] = await getTermStats('Kurzfassung')
    expect(stats[2023] ?? 0).toBe(0)
  })

  it('rejects a second document for the same edition', async () => {
    await expect(
      pool.query(
        `INSERT INTO document (year, jurisdiction, title, file_url, document_type, language)
         VALUES (2023, 'Bund', 'Duplicate', '/pdfs/duplicate-edition.pdf', 'kurzfassung', 'de')`
      )
    ).rejects.toThrow(/document_edition_key/)
  })
})
