import { describe, it, expect } from 'vitest'
import { coveredYears, gapRanges } from '@/components/CoverageMatrix'

describe('gapRanges', () => {
  it('lists missing years between the first and last year', () => {
    expect(gapRanges([1977, 1978, 1983, 1987, 1988, 1990], 1977, 1990)).toBe('1979–1982, 1984–1986, 1989')
  })

  it('reports missing years at both edges', () => {
    expect(gapRanges([2003, 2004], 2002, 2025)).toBe('2002, 2005–2025')
    expect(gapRanges([], 2013, 2015)).toBe('2013–2015')
  })

  it('is empty for an unbroken run', () => {
    expect(gapRanges([2001, 2002, 2003], 2001, 2003)).toBe('')
  })

  it('does not count years without a published report', () => {
    expect(gapRanges([1990, 2000], 1990, 2000, [1991, 1992, 1993, 1994, 1995, 1996, 1997, 1998, 1999])).toBe('')
    expect(gapRanges([2012, 2013, 2015, 2016], 2012, 2016, [2014])).toBe('')
  })

  it('ignores order', () => {
    expect(gapRanges([2025, 2020, 2021], 2020, 2025)).toBe('2022–2024')
  })
})

describe('coveredYears', () => {
  it('adds the second year of a combined report', () => {
    expect(coveredYears('Sachsen-Anhalt', [1992, 1994]).sort()).toEqual([1992, 1993, 1994])
  })

  it('leaves authorities without combined reports unchanged', () => {
    expect(coveredYears('Bremen', [2002, 2003])).toEqual([2002, 2003])
  })
})
