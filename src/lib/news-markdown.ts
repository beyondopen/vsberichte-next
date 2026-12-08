/** Frontmatter handling for the markdown news articles in content/news. */

export const REQUIRED = ['title', 'date', 'slug'] as const

export type Post = { file: string; meta: Record<string, string | string[]>; body: string }

/** Parses the flat frontmatter of the posts: `key: value`, quoted strings, `[a, b]` lists. */
export function parsePost(file: string, text: string): Post {
  const match = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!match) throw new Error(`${file}: no frontmatter`)
  const meta: Post['meta'] = {}
  for (const line of match[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*(.*)$/)
    if (!kv) continue
    const value = kv[2].trim()
    meta[kv[1]] = value.startsWith('[')
      ? value.slice(1, -1).split(',').map((v) => v.trim()).filter(Boolean)
      : value.replace(/^"(.*)"$/, '$1')
  }
  return { file, meta, body: match[2] }
}

export function missingFields(post: Post): string[] {
  return REQUIRED.filter((key) => !post.meta[key]).map((key) => `${post.file}: ${key}`)
}
