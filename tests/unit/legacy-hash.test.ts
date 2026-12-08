import { describe, it, expect } from 'vitest'
import { legacyHashTarget } from '@/components/LegacyHashRedirect'

describe('legacyHashTarget', () => {
  it('maps sections of the former homepage to their pages', () => {
    expect(legacyHashTarget('#faq')).toBe('/seite/faq')
    expect(legacyHashTarget('#ueber')).toBe('/seite/ueber-uns')
    expect(legacyHashTarget('#kontakt')).toBe('/seite/kontakt')
    expect(legacyHashTarget('#Partner')).toBe('/seite/ueber-uns')
  })

  it('maps jurisdiction anchors, also percent-encoded, to the report list', () => {
    expect(legacyHashTarget('#th%C3%BCringen')).toBe('/berichte#thüringen')
    expect(legacyHashTarget('#bund')).toBe('/berichte#bund')
  })

  it('leaves the newsletter anchor and unknown hashes on the page', () => {
    expect(legacyHashTarget('#newsletter')).toBeNull()
    expect(legacyHashTarget('#offene-daten')).toBeNull()
    expect(legacyHashTarget('#unterstuetzer')).toBeNull()
    expect(legacyHashTarget('')).toBeNull()
  })
})
