/**
 * Create or update CMS pages and news articles from content/pages and content/news, images included.
 * Run with: npx tsx scripts/seed-content.ts
 */
import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { importNews, importPages } from '../src/lib/content-import'

async function seed() {
  const payload = await getPayload({ config })
  await importPages({ payload })
  await importNews({ payload })
  process.exit(0)
}

seed().catch((err) => {
  console.error(err)
  process.exit(1)
})
