import { describe, it, expect } from 'vitest'
import { formatPerWords, trendAxis } from '@/lib/frequency'

describe('formatPerWords', () => {
  it('scales per-word frequencies to mentions per 100,000 words', () => {
    expect(formatPerWords(0.0000123)).toBe('1,23')
    expect(formatPerWords(0.0014062)).toBe('140,62')
  })

  it('shows zero only for zero', () => {
    expect(formatPerWords(0)).toBe('0')
    expect(formatPerWords(0.00000001)).toBe('< 0,01')
  })
})

describe('trendAxis', () => {
  it('distinguishes no matches from a gap between reports', () => {
    const values = { 2019: 0, 2021: 0.001 }
    const { axis, years, series } = trendAxis([['example', values]])
    expect(axis).toEqual([2019, 2020, 2021])
    expect(years).toEqual([2019, 2021])
    expect(series(values)).toEqual({ showSymbol: true, data: [0, null, 100] })
  })

  it('leaves an empty series empty and shows a lone observation', () => {
    expect(trendAxis([]).axis).toEqual([])
    const values = { 2020: 0.001 }
    expect(trendAxis([['example', values]]).series(values)).toEqual({ showSymbol: true, data: [100] })
  })
})
