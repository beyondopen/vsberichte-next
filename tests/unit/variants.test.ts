import { describe, it, expect } from 'vitest'
import { documentPath, languageName, parseVariant, variantLabel, variantSlug } from '@/lib/variants'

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
})
