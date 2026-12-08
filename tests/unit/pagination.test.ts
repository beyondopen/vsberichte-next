import { describe, it, expect } from 'vitest'
import { paginationItems, pageUrl } from '@/lib/pagination'

describe('paginationItems', () => {
  it('shows nothing for a single page', () => {
    expect(paginationItems(1, 1)).toEqual([])
  })

  it('lists every page when there are few', () => {
    expect(paginationItems(1, 3)).toEqual([1, 2, 3])
  })

  it('shows first, last and the neighbours of the current page with gaps', () => {
    expect(paginationItems(10, 229)).toEqual([1, '...', 9, 10, 11, '...', 229])
  })

  it('has no leading gap near the start and no trailing gap near the end', () => {
    expect(paginationItems(2, 229)).toEqual([1, 2, 3, '...', 229])
    expect(paginationItems(228, 229)).toEqual([1, '...', 227, 228, 229])
  })
})

describe('pageUrl', () => {
  it('appends seite with the right separator', () => {
    expect(pageUrl('/suche?q=antifa', 2)).toBe('/suche?q=antifa&seite=2')
    expect(pageUrl('/suche', 3)).toBe('/suche?seite=3')
  })
})
