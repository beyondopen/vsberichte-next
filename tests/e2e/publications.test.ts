import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { copyFileSync, rmSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { Pool } from 'pg'

// The seed holds no publications; the test adds one brochure whose page copies the seed's first page.
const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const FILE = '/pdfs/e2e-bund-2023-broschuere-reichsbuerger.pdf'
const IMAGE = '/images/e2e-bund-2023-broschuere-reichsbuerger_0.jpg'
const TITLE = 'Reichsbürger und Selbstverwalter'
const DATA_DIR = process.env.DATA_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data')

async function removeFixtures() {
  await pool.query(`DELETE FROM document_page WHERE document_id IN (SELECT id FROM document WHERE file_url = $1)`, [FILE])
  await pool.query(`DELETE FROM document WHERE file_url = $1`, [FILE])
}

test.describe('publications', () => {
  test.beforeAll(async () => {
    await removeFixtures()
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO document (year, title, jurisdiction, file_url, num_pages, document_type, language, slug)
       VALUES (2023, $1, 'Bund', $2, 1, 'broschuere', 'de', 'reichsbuerger') RETURNING id`,
      [TITLE, FILE]
    )
    copyFileSync(path.join(DATA_DIR, 'images/vsbericht-bfv-seed-2023_0.jpg'), path.join(DATA_DIR, IMAGE))
    await pool.query(
      `INSERT INTO document_page (document_id, page_number, content, file_url)
       SELECT $1, 1, content, $2 FROM document_page
       WHERE document_id = (SELECT id FROM document WHERE file_url = '/pdfs/vsbericht-bfv-seed-2023.pdf') AND page_number = 1`,
      [rows[0].id, IMAGE]
    )
  })

  test.afterAll(async () => {
    await removeFixtures()
    await pool.end()
    rmSync(path.join(DATA_DIR, IMAGE), { force: true })
  })

  test('the list shows the brochure and links to its page', async ({ page }) => {
    await page.goto('/publikationen')
    await expect(page.getByRole('heading', { level: 1, name: 'Publikationen' })).toBeVisible()
    await expect(page.getByText('1 Publikation von Bund und Ländern')).toBeVisible()
    await page.getByRole('link', { name: TITLE }).click()
    await expect(page).toHaveURL(/\/bund\/2023\/broschuere\/reichsbuerger$/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(TITLE)
    await expect(page.getByRole('link', { name: 'Publikationen' }).first()).toBeVisible()
  })

  test('filters narrow the list and an empty result offers the way back', async ({ page }) => {
    await page.goto('/publikationen?type=flyer')
    await expect(page.getByText('Keine Publikationen mit diesen Filtern.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Alle Publikationen anzeigen' })).toHaveAttribute('href', '/publikationen')
  })

  test('publication types on /berichte lead to the publication list', async ({ page }) => {
    await page.goto('/berichte?type=broschuere&jurisdiction=Bund')
    await expect(page).toHaveURL(/\/publikationen\?type=broschuere&jurisdiction=Bund$/)
    await expect(page.getByRole('link', { name: TITLE })).toBeVisible()
    await page.goto('/berichte?type=broschuere&jurisdiction=Bund&min_year=2024')
    await expect(page).toHaveURL(/\/publikationen\?type=broschuere&jurisdiction=Bund&min_year=2024$/)
    await expect(page.getByText('Keine Publikationen mit diesen Filtern.')).toBeVisible()
  })

  test('the API and the text export serve the publication', async ({ request }) => {
    const api = await request.get('/api/bund/2023/broschuere/reichsbuerger')
    expect(api.status()).toBe(200)
    expect((await api.json()).slug).toBe('reichsbuerger')
    expect((await request.get('/text-export/bund-2023-broschuere--reichsbuerger')).status()).toBe(200)
    expect((await request.get('/bund/2023/broschuere')).status()).toBe(404)
    expect((await request.get('/bund/2023/kurzfassung/reichsbuerger')).status()).toBe(404)
  })

  test('the search includes publications only when asked to', async ({ page }) => {
    await page.goto('/suche?q=Verfassungsschutz')
    await expect(page.getByRole('link', { name: TITLE })).toHaveCount(0)
    await page.goto('/suche?q=Verfassungsschutz&publikationen=1')
    await expect(page.getByRole('checkbox', { name: 'Publikationen einbeziehen' })).toBeChecked()
    await expect(page.getByRole('link', { name: TITLE }).first()).toBeVisible()
  })

  for (const scheme of ['light', 'dark'] as const) {
    test(`the list and the publication page pass WCAG AA (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      for (const url of ['/publikationen', '/bund/2023/broschuere/reichsbuerger', '/suche?q=Verfassungsschutz&publikationen=1']) {
        await page.goto(url)
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
        expect(violations.map((v) => `${url}: ${v.id}`)).toEqual([])
      }
    })
  }
})
