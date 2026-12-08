import { unstable_cache } from 'next/cache'

import pool from '@/lib/db'
import { CURRENT_REPORT_SQL, MAIN_DOCUMENT_TYPE, MAIN_REPORT_SQL, PRIMARY_LANGUAGE, type Variant } from '@/lib/variants'
import { jurisdictions } from '@/lib/jurisdictions'

export interface Document {
  id: number
  year: number
  title: string
  jurisdiction: string
  file_url: string
  num_pages: number
  document_type: string
  /** ISO 639-1 code, e.g. "de". */
  language: string
}

export interface DocumentPage {
  id: number
  document_id: number
  page_number: number
  content: string
  file_url: string
}

export interface JurisdictionIndex {
  jurisdiction: string
  years: number[]
}

/**
 * Get all jurisdictions with their available years (descending).
 * Returns the index data and total document count.
 * Optionally filters by document type.
 * Cached: used by the homepage, /berichte, /api and the sitemap; call sites
 * only pass fixed documentType values, so cache keys stay bounded.
 */
export const getIndex = unstable_cache(
  async (documentType?: string): Promise<{ index: JurisdictionIndex[]; total: number }> => {
  let result
  if (documentType) {
    result = await pool.query<{ jurisdiction: string; year: number }>(
      `SELECT d.jurisdiction, d.year FROM document d WHERE d.document_type = $1 AND d.language = $2 AND ${CURRENT_REPORT_SQL} ORDER BY d.jurisdiction, d.year DESC`,
      [documentType, PRIMARY_LANGUAGE]
    )
  } else {
    result = await pool.query<{ jurisdiction: string; year: number }>(
      `SELECT d.jurisdiction, d.year FROM document d WHERE ${CURRENT_REPORT_SQL} ORDER BY d.jurisdiction, d.year DESC`
    )
  }

  const byJurisdiction = new Map<string, number[]>()
  for (const row of result.rows) {
    const years = byJurisdiction.get(row.jurisdiction) || []
    years.push(row.year)
    byJurisdiction.set(row.jurisdiction, years)
  }

  const index: JurisdictionIndex[] = jurisdictions.map(j => ({
    jurisdiction: j,
    years: byJurisdiction.get(j) || [],
  }))

  const total = result.rowCount ?? 0
  return { index, total }
  },
  ['document-index'],
  { revalidate: 3600, tags: ['corpus'] }
)

export interface YearBounds {
  minYear: number
  maxYear: number
}

/**
 * Earliest and latest report year in the corpus — the bounds for the
 * year-range filters. Falls back to 1950/current year while the DB is
 * empty (e.g. a fresh dev setup).
 */
export const getYearBounds = unstable_cache(
  async (): Promise<YearBounds> => {
    const result = await pool.query<{ min_year: number | null; max_year: number | null }>(
      `SELECT MIN(d.year) AS min_year, MAX(d.year) AS max_year FROM document d WHERE ${CURRENT_REPORT_SQL}`
    )
    const { min_year, max_year } = result.rows[0]
    // Report years can't lie in the future — guards against bad ingests
    // (e.g. test documents with year 2099).
    const currentYear = new Date().getFullYear()
    const maxYear = Math.min(max_year ?? currentYear, currentYear)
    const minYear = Math.min(min_year ?? 1950, maxYear)
    return { minYear, maxYear }
  },
  ['year-bounds'],
  { revalidate: 3600, tags: ['corpus'] }
)

export interface DocumentFilter {
  documentType?: string
  language?: string
  /** Empty array = no constraint (all jurisdictions). */
  jurisdictions?: string[]
  minYear?: number
  maxYear?: number
}

/**
 * Get documents matching the given filters.
 */
export async function getFilteredDocuments(filters: DocumentFilter = {}): Promise<Document[]> {
  let query = `SELECT * FROM document d WHERE ${CURRENT_REPORT_SQL}`
  const params: (string | number | string[])[] = []
  let paramIdx = 1

  if (filters.documentType && filters.documentType !== 'alle') {
    query += ` AND d.document_type = $${paramIdx++}`
    params.push(filters.documentType)
  }
  if (filters.language) {
    query += ` AND d.language = $${paramIdx++}`
    params.push(filters.language)
  }
  if (filters.jurisdictions && filters.jurisdictions.length > 0) {
    // pg binds a JS string array as a single text[] parameter
    query += ` AND d.jurisdiction = ANY($${paramIdx++}::text[])`
    params.push(filters.jurisdictions)
  }
  if (filters.minYear) {
    query += ` AND d.year >= $${paramIdx++}`
    params.push(filters.minYear)
  }
  if (filters.maxYear) {
    query += ` AND d.year <= $${paramIdx++}`
    params.push(filters.maxYear)
  }

  query += ' ORDER BY d.year DESC, d.jurisdiction'
  const { rows } = await pool.query(query, params)
  return rows
}

/**
 * Get a single document by jurisdiction and year.
 */
export async function getDocument(
  jurisdiction: string,
  year: number,
  variant: Variant = { documentType: MAIN_DOCUMENT_TYPE, language: PRIMARY_LANGUAGE }
): Promise<Document | null> {
  const result = await pool.query<Document>(
    `SELECT id, year, title, jurisdiction, file_url, num_pages, document_type, language
     FROM document
     WHERE jurisdiction = $1 AND year = $2 AND document_type = $3 AND language = $4
       AND slug = '' AND revision_date IS NULL
     ORDER BY id
     LIMIT 1`,
    [jurisdiction, year, variant.documentType, variant.language]
  )
  return result.rows[0] ?? null
}

/** All documents of one jurisdiction and year: the main report and its variants, main report first. */
export async function getEditions(jurisdiction: string, year: number): Promise<Document[]> {
  const result = await pool.query<Document>(
    `SELECT d.id, d.year, d.title, d.jurisdiction, d.file_url, d.num_pages, d.document_type, d.language
     FROM document d
     WHERE d.jurisdiction = $1 AND d.year = $2 AND ${CURRENT_REPORT_SQL}
     ORDER BY (${MAIN_REPORT_SQL}) DESC, d.document_type, d.language, d.id`,
    [jurisdiction, year]
  )
  return result.rows
}

/**
 * Get all pages for a document, ordered by page number.
 */
export async function getDocumentPages(documentId: number): Promise<DocumentPage[]> {
  const result = await pool.query<DocumentPage>(
    `SELECT id, document_id, page_number, content, file_url
     FROM document_page
     WHERE document_id = $1
     ORDER BY page_number`,
    [documentId]
  )
  return result.rows
}

/**
 * Total pages of all main reports.
 */
export const getMainReportPageCount = unstable_cache(
  async (): Promise<number> => {
    const result = await pool.query<{ pages: string | null }>(
      `SELECT SUM(d.num_pages) AS pages FROM document d WHERE ${MAIN_REPORT_SQL}`
    )
    return parseInt(result.rows[0].pages ?? '0', 10)
  },
  ['main-report-page-count'],
  { revalidate: 3600, tags: ['corpus'] }
)

export interface CoverImage {
  file_url: string
  jurisdiction: string
  year: number
}

/**
 * Title pages of up to `limit` main reports, in a stable mixed order across
 * authorities and decades.
 */
export const getCoverImages = unstable_cache(
  async (limit: number): Promise<CoverImage[]> => {
    const result = await pool.query<CoverImage>(
      `SELECT p.file_url, d.jurisdiction, d.year
       FROM document d
       JOIN document_page p ON p.document_id = d.id AND p.page_number = 1
       WHERE ${MAIN_REPORT_SQL}
       ORDER BY md5(d.file_url)
       LIMIT $1`,
      [limit]
    )
    return result.rows
  },
  ['cover-images'],
  { revalidate: 3600, tags: ['corpus'] }
)

/**
 * Get total word count for a document (sum of all token counts).
 */
export async function getWordCount(documentId: number): Promise<number> {
  const result = await pool.query<{ total: string | null }>(
    'SELECT SUM(count) as total FROM token_count WHERE document_id = $1',
    [documentId]
  )
  return parseInt(result.rows[0]?.total ?? '0', 10)
}

/**
 * Years of the jurisdiction's other main reports (excludes given year).
 */
export async function getRelatedYears(jurisdiction: string, excludeYear: number): Promise<number[]> {
  const result = await pool.query<{ year: number }>(
    `SELECT DISTINCT d.year FROM document d
     WHERE d.jurisdiction = $1 AND d.year != $2 AND ${MAIN_REPORT_SQL}
     ORDER BY d.year DESC`,
    [jurisdiction, excludeYear]
  )
  return result.rows.map(r => r.year)
}

/** Languages present in the corpus as ISO 639-1 codes, most documents first. */
export async function getLanguages(): Promise<string[]> {
  const { rows } = await pool.query<{ language: string }>(
    `SELECT d.language FROM document d WHERE ${CURRENT_REPORT_SQL} GROUP BY d.language ORDER BY COUNT(*) DESC, d.language`
  )
  return rows.map((r) => r.language)
}

