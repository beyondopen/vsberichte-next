import { describe, it, expect } from 'vitest'
import {
  documentKey,
  documentPath,
  isPublicationType,
  parseDocumentKey,
  parsePublicationSlug,
  formatRevisionDate,
  languageName,
  parseRevisionDate,
  parseVariant,
  revisionPath,
  variantLabel,
  variantSlug,
} from '@/lib/variants'

describe('variants', () => {
  const cases = [
    { slug: 'kurzfassung', variant: { documentType: 'kurzfassung', language: 'de' } },
    { slug: 'en', variant: { documentType: 'jahresbericht', language: 'en' } },
    { slug: 'kurzfassung-en', variant: { documentType: 'kurzfassung', language: 'en' } },
    { slug: 'parlamentarisch', variant: { documentType: 'parlamentarisch', language: 'de' } },
  ]

  it.each(cases)('round-trips $slug', ({ slug, variant }) => {
    expect(variantSlug(variant)).toBe(slug)
    expect(parseVariant(slug)).toEqual(variant)
  })

  it('gives the main report no slug and rejects it as a variant', () => {
    expect(variantSlug({ documentType: 'jahresbericht', language: 'de' })).toBe('')
    expect(parseVariant('jahresbericht')).toBeNull()
    expect(parseVariant('de')).toBeNull()
  })

  it.each(['', 'eng', 'EN', 'unbekannt', 'kurzfassung-en-x', 'toString', 'en-kurzfassung'])(
    'rejects %j',
    (slug) => expect(parseVariant(slug)).toBeNull()
  )

  it('builds viewer paths', () => {
    expect(documentPath('bund', 2023, { documentType: 'jahresbericht', language: 'de' })).toBe('/bund/2023')
    expect(documentPath('berlin', 2008, { documentType: 'jahresbericht', language: 'en' })).toBe('/berlin/2008/en')
  })

  it('labels variants in German', () => {
    expect(variantLabel({ documentType: 'jahresbericht', language: 'de' })).toBe('')
    expect(variantLabel({ documentType: 'jahresbericht', language: 'en' })).toBe('Englisch')
    expect(variantLabel({ documentType: 'kurzfassung', language: 'en' })).toBe('Kurzfassung (Englisch)')
    expect(languageName('tr')).toBe('Türkisch')
  })

  it('accepts only real days as revision dates', () => {
    expect(parseRevisionDate('2019-06-30')).toBe('2019-06-30')
    expect(parseRevisionDate('2024-02-29')).toBe('2024-02-29')
    for (const bad of ['2019-13-01', '2019-02-30', '2023-02-29', '2019-6-30', '30.06.2019', '']) {
      expect(parseRevisionDate(bad)).toBeNull()
    }
  })

  it('formats and links earlier states', () => {
    expect(formatRevisionDate('2019-06-30')).toBe('30.06.2019')
    expect(revisionPath('sachsen', 2018, { documentType: 'jahresbericht', language: 'de' }, '2019-06-30')).toBe(
      '/sachsen/2018/stand/2019-06-30'
    )
    expect(revisionPath('bund', 2023, { documentType: 'kurzfassung', language: 'de' }, '2023-06-01')).toBe(
      '/bund/2023/kurzfassung/stand/2023-06-01'
    )
  })
})

describe('publications', () => {
  const brochure = { documentType: 'broschuere', language: 'de', slug: 'reichsbuerger' }

  it('knows which types are publications', () => {
    expect(['lagebild', 'broschuere', 'kompendium', 'flyer'].every(isPublicationType)).toBe(true)
    expect(['jahresbericht', 'kurzfassung', 'parlamentarisch'].some(isPublicationType)).toBe(false)
  })

  it('accepts only lowercase slugs and reserves "stand"', () => {
    expect(parsePublicationSlug('reichsbuerger-und-selbstverwalter')).toBe('reichsbuerger-und-selbstverwalter')
    for (const bad of ['stand', 'Reichsbuerger', 'a--b', '-a', 'a-', '', 'ä']) {
      expect(parsePublicationSlug(bad)).toBeNull()
    }
  })

  it('builds paths and export keys with the slug', () => {
    expect(documentPath('bund', 2023, brochure)).toBe('/bund/2023/broschuere/reichsbuerger')
    expect(revisionPath('bund', 2023, brochure, '2023-06-01')).toBe('/bund/2023/broschuere/reichsbuerger/stand/2023-06-01')
    expect(documentKey('bund', 2023, brochure)).toBe('bund-2023-broschuere--reichsbuerger')
    expect(documentKey('bund', 2023, { documentType: 'kurzfassung', language: 'de' })).toBe('bund-2023-kurzfassung')
    expect(documentKey('bund', 2023, { documentType: 'jahresbericht', language: 'de' })).toBe('bund-2023')
  })

  it('round-trips export keys and refuses mismatched ones', () => {
    expect(parseDocumentKey('bund-2023-broschuere--reichsbuerger')).toEqual({ jurisdictionSlug: 'bund', year: 2023, variant: brochure })
    expect(parseDocumentKey('baden-wuerttemberg-2023')).toEqual({ jurisdictionSlug: 'baden-wuerttemberg', year: 2023, variant: undefined })
    expect(parseDocumentKey('berlin-2008-en')).toEqual({ jurisdictionSlug: 'berlin', year: 2008, variant: { documentType: 'jahresbericht', language: 'en' } })
    for (const bad of ['bund-2023-broschuere', 'bund-2023-kurzfassung--x', 'bund-2023--x', 'bund', 'bund-2023-broschuere--stand']) {
      expect(parseDocumentKey(bad), bad).toBeNull()
    }
  })
})
