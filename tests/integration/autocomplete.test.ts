import { describe, it, expect } from 'vitest'
import './setup'
import pool from '@/lib/db'
import { getAutocompleteSuggestions } from '@/lib/queries/autocomplete'

describe('autocomplete queries (integration)', () => {
  it('returns suggestions for "nsu"', async () => {
    const suggestions = await getAutocompleteSuggestions('nsu')
    expect(suggestions.length).toBeGreaterThan(0)
    // Every suggestion should start with "nsu"
    for (const s of suggestions) {
      expect(s.toLowerCase().startsWith('nsu')).toBe(true)
    }
  })

  it('skips OCR fragments with digits or punctuation', async () => {
    await pool.query(
      `INSERT INTO token_count (token, count, document_id)
       SELECT t, 100000, (SELECT MIN(id) FROM document) FROM unnest($1::text[]) t`,
      [['zzqx1.', 'zzqx10', 'zzqx%', 'zzqx-gipfel']]
    )
    try {
      expect(await getAutocompleteSuggestions('zzqx')).toEqual(['zzqx-gipfel'])
    } finally {
      await pool.query(`DELETE FROM token_count WHERE token LIKE 'zzqx%'`)
    }
  })

  it('orders suggestions by frequency, most frequent first', async () => {
    const suggestions = await getAutocompleteSuggestions('extrem')
    const { rows } = await pool.query<{ token: string; max: number }>(
      `SELECT token, SUM(count) AS max FROM token_count WHERE token = ANY($1) GROUP BY token`,
      [suggestions]
    )
    const freq = new Map(rows.map(r => [r.token, Number(r.max)]))
    const counts = suggestions.map(s => freq.get(s) ?? -1)
    expect(counts.length).toBeGreaterThan(1)
    expect(counts).toEqual([...counts].sort((a, b) => b - a))
  })

  it('returns suggestions for "verfassungsschutz"', async () => {
    const suggestions = await getAutocompleteSuggestions('verfassungsschutz')
    expect(suggestions.length).toBeGreaterThan(0)
  })

  it('returns empty for empty string', async () => {
    const suggestions = await getAutocompleteSuggestions('')
    expect(suggestions).toEqual([])
  })

  it('returns empty for whitespace-only string', async () => {
    const suggestions = await getAutocompleteSuggestions('   ')
    expect(suggestions).toEqual([])
  })

  it('returns empty for queries with double quotes', async () => {
    const suggestions = await getAutocompleteSuggestions('"extremismus"')
    expect(suggestions).toEqual([])
  })

  it('returns empty for queries with parentheses', async () => {
    const suggestions = await getAutocompleteSuggestions('(test)')
    expect(suggestions).toEqual([])
  })

  it('returns empty for queries with boolean operators', async () => {
    const andSuggestions = await getAutocompleteSuggestions('nsu and bnd')
    expect(andSuggestions).toEqual([])

    const orSuggestions = await getAutocompleteSuggestions('nsu or bnd')
    expect(orSuggestions).toEqual([])
  })

  it('returns at most 10 suggestions', async () => {
    const suggestions = await getAutocompleteSuggestions('d')
    expect(suggestions.length).toBeLessThanOrEqual(10)
  })

  it('handles multi-token queries', async () => {
    // "nsu komplex" - "nsu" must exist as a token, then prefix-match on "komplex"
    const suggestions = await getAutocompleteSuggestions('nsu k')
    // Each suggestion should start with "nsu "
    for (const s of suggestions) {
      expect(s.toLowerCase().startsWith('nsu ')).toBe(true)
    }
  })
})
