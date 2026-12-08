/**
 * Create or update news articles from content/news/*.md, images included.
 * Run with: npx tsx scripts/seed-news.ts
 */
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { importNews } from '../src/lib/news-import'

async function seed() {
  const payload = await getPayload({ config })
  await importNews({ payload })
  process.exit(0)
}

seed().catch((err) => {
  console.error(err)
  process.exit(1)
})
