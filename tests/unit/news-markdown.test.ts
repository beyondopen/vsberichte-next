import { describe, it, expect } from 'vitest'
import { parsePost, missingFields } from '@/lib/news-markdown'

describe('parsePost', () => {
  it('reads quoted strings, dates and tag lists', () => {
    const post = parsePost('a.md', '---\ntitle: "Ein: Titel"\ndate: 2020-01-03\ntags: [Talk, CCC]\nslug: a\n---\n\nText\n')
    expect(post.meta).toEqual({ title: 'Ein: Titel', date: '2020-01-03', tags: ['Talk', 'CCC'], slug: 'a' })
    expect(post.body).toBe('\nText\n')
  })

  it('rejects a file without frontmatter', () => {
    expect(() => parsePost('b.md', 'Text')).toThrow('b.md: no frontmatter')
  })
})

describe('missingFields', () => {
  it('lists every missing required field', () => {
    expect(missingFields(parsePost('c.md', '---\ntitle: T\n---\n'))).toEqual(['c.md: date', 'c.md: slug'])
  })

  it('passes a complete post', () => {
    expect(missingFields(parsePost('d.md', '---\ntitle: T\ndate: 2020-01-01\nslug: d\n---\n'))).toEqual([])
  })
})
