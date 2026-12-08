import { describe, it, expect } from 'vitest'
import { formatPerWords } from '@/lib/frequency'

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
