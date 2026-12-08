import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { importPages, PAGES_DIR, readPosts } from '../src/lib/content-import'

/**
 * Imports the pages in content/pages, replacing earlier versions with the same slug.
 * The privacy policy is the operator's (see the footer link), so no local page stays.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await importPages({ payload, req })
  await payload.delete({ collection: 'pages', where: { slug: { equals: 'datenschutz' } }, req })
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  const slugs = readPosts(PAGES_DIR).map((p) => p.meta.slug as string)
  await payload.delete({ collection: 'pages', where: { slug: { in: slugs } }, req })
}
