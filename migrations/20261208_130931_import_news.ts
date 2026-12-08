import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { importNews, NEWS_DIR, readPosts } from '../src/lib/content-import'

/** Imports the articles in content/news, replacing earlier versions with the same slug. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await importNews({ payload, req })
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  const slugs = readPosts(NEWS_DIR).map((p) => p.meta.slug as string)
  await payload.delete({ collection: 'news-articles', where: { slug: { in: slugs } }, req })
}
