import fs from 'node:fs'
import path from 'node:path'
import type { Payload, PayloadRequest } from 'payload'
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { editorFeatures } from './editor-features'
import { missingFields, NEWS_REQUIRED, PAGE_REQUIRED, parsePost, selectPages, type Post } from './content-markdown'

export const NEWS_DIR = path.resolve(process.cwd(), 'content/news')
export const PAGES_DIR = path.resolve(process.cwd(), 'content/pages')

export function readPosts(dir: string) {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => parsePost(f, fs.readFileSync(path.join(dir, f), 'utf8')))
}

type Args = { payload: Payload; req?: Partial<PayloadRequest>; dir?: string; log?: (line: string) => void }
type Collection = 'news-articles' | 'pages'

/** Creates or updates every article in `dir` by slug; images are uploaded once and replaced when their size changes. */
export async function importNews({ payload, req, dir = NEWS_DIR, log = console.log }: Args): Promise<string[]> {
  return importMarkdown(payload, req, dir, log, 'news-articles', NEWS_REQUIRED, async (post, content, upsertMedia) => {
    const { title, date, slug, coverImage } = post.meta as Record<string, string>
    const tags = (post.meta.tags as string[] | undefined) ?? []
    return {
      title,
      slug,
      publishedDate: date,
      tags: tags.map((tag) => ({ tag })),
      content,
      featuredImage: coverImage ? await upsertMedia(coverImage, title) : null,
      _status: 'published' as const,
    }
  })
}

/** Creates or updates CMS pages by slug, optionally limited to a named subset. */
export async function importPages({ payload, req, dir = PAGES_DIR, log = console.log, only }: Args & { only?: readonly string[] }): Promise<string[]> {
  return importMarkdown(payload, req, dir, log, 'pages', PAGE_REQUIRED, async (post, content) => {
    const { title, slug } = post.meta as Record<string, string>
    return { title, slug, content }
  }, only)
}

type UpsertMedia = (relPath: string, alt: string) => Promise<number | string>

async function importMarkdown(
  payload: Payload,
  req: Partial<PayloadRequest> | undefined,
  dir: string,
  log: (line: string) => void,
  collection: Collection,
  required: readonly string[],
  toData: (post: Post, content: ReturnType<typeof convertMarkdownToLexical>, upsertMedia: UpsertMedia) => Promise<Record<string, unknown>>,
  only?: readonly string[],
): Promise<string[]> {
  const all = readPosts(dir)
  const posts = only ? selectPages(all, only) : all

  const missing = posts.flatMap((p) => missingFields(p, required))
  if (missing.length > 0) throw new Error(`Missing required frontmatter:\n${missing.join('\n')}`)
  const images = posts.flatMap((p) => imagePaths(p.body, p.meta.coverImage as string | undefined))
  const absent = images.filter((rel) => !fs.existsSync(path.join(dir, rel)))
  if (absent.length > 0) throw new Error(`Missing images:\n${absent.join('\n')}`)

  const editorConfig = await editorConfigFactory.fromFeatures({ config: payload.config, features: editorFeatures })

  const upsertMedia: UpsertMedia = async (relPath, alt) => {
    const existing = await payload.find({
      collection: 'media',
      where: { filename: { equals: path.basename(relPath) } },
      limit: 1,
      req,
    })
    const current = existing.docs[0]
    const filePath = path.join(dir, relPath)
    if (current && current.filesize === fs.statSync(filePath).size) return current.id
    if (current) {
      await payload.update({ collection: 'media', id: current.id, data: { alt }, filePath, overwriteExistingFiles: true, req })
      log(`  replaced ${relPath}`)
      return current.id
    }
    const created = await payload.create({ collection: 'media', data: { alt }, filePath, req })
    log(`  uploaded ${relPath}`)
    return created.id
  }

  const slugs: string[] = []
  for (const post of posts) {
    const slug = post.meta.slug as string
    log(slug)

    let markdown = post.body
    for (const [image, alt, relPath] of [...markdown.matchAll(IMAGE)]) {
      markdown = markdown.replace(image, `![media:${await upsertMedia(relPath, alt || (post.meta.title as string))}]()`)
    }
    const data = await toData(post, convertMarkdownToLexical({ editorConfig, markdown }), upsertMedia)

    const existing = await payload.find({ collection, where: { slug: { equals: slug } }, limit: 1, req })
    if (existing.docs[0]) {
      await payload.update({ collection, id: existing.docs[0].id, data, req })
      log('  updated')
    } else {
      await payload.create({ collection, data, req } as Parameters<typeof payload.create>[0])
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
