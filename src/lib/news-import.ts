import fs from 'node:fs'
import path from 'node:path'
import type { Payload, PayloadRequest } from 'payload'
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { editorFeatures } from './editor-features'
import { missingFields, parsePost } from './news-markdown'

export const NEWS_DIR = path.resolve(process.cwd(), 'content/news')

export function readPosts(dir = NEWS_DIR) {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => parsePost(f, fs.readFileSync(path.join(dir, f), 'utf8')))
}

type Args = { payload: Payload; req?: Partial<PayloadRequest>; dir?: string; log?: (line: string) => void }

/** Creates or updates every article in `dir` by slug and uploads its images once. */
export async function importNews({ payload, req, dir = NEWS_DIR, log = console.log }: Args): Promise<string[]> {
  const posts = readPosts(dir)

  const missing = posts.flatMap(missingFields)
  if (missing.length > 0) throw new Error(`Missing required frontmatter:\n${missing.join('\n')}`)
  const images = posts.flatMap((p) => imagePaths(p.body, p.meta.coverImage as string | undefined))
  const absent = images.filter((rel) => !fs.existsSync(path.join(dir, rel)))
  if (absent.length > 0) throw new Error(`Missing images:\n${absent.join('\n')}`)

  const editorConfig = await editorConfigFactory.fromFeatures({ config: payload.config, features: editorFeatures })

  const upsertMedia = async (relPath: string, alt: string) => {
    const existing = await payload.find({
      collection: 'media',
      where: { filename: { equals: path.basename(relPath) } },
      limit: 1,
      req,
    })
    if (existing.docs[0]) return existing.docs[0].id
    const created = await payload.create({ collection: 'media', data: { alt }, filePath: path.join(dir, relPath), req })
    log(`  uploaded ${relPath}`)
    return created.id
  }

  const slugs: string[] = []
  for (const post of posts) {
    const { title, date, slug, coverImage } = post.meta as Record<string, string>
    const tags = (post.meta.tags as string[] | undefined) ?? []
    log(slug)

    let markdown = post.body
    for (const [image, alt, relPath] of [...markdown.matchAll(IMAGE)]) {
      markdown = markdown.replace(image, `![media:${await upsertMedia(relPath, alt || title)}]()`)
    }

    const data = {
      title,
      slug,
      publishedDate: date,
      tags: tags.map((tag) => ({ tag })),
      content: convertMarkdownToLexical({ editorConfig, markdown }),
      featuredImage: coverImage ? await upsertMedia(coverImage, title) : null,
      _status: 'published' as const,
    }

    const existing = await payload.find({ collection: 'news-articles', where: { slug: { equals: slug } }, limit: 1, req })
    if (existing.docs[0]) {
      await payload.update({ collection: 'news-articles', id: existing.docs[0].id, data, req })
      log('  updated')
    } else {
      await payload.create({ collection: 'news-articles', data, req })
      log('  created')
    }
    slugs.push(slug)
  }
  return slugs
}

const IMAGE = /!\[([^\]]*)\]\((images\/[^)]+)\)/g

function imagePaths(body: string, cover?: string): string[] {
  return [...body.matchAll(IMAGE)].map((m) => m[2]).concat(cover ? [cover] : [])
}
