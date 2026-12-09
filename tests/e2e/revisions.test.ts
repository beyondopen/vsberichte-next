import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { Pool } from 'pg'

// Seed: Bund 2023 is a current Jahresbericht; the test adds an earlier state of it
// whose one page shows a copy of the seed's first page image.
const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const FILE = '/pdfs/e2e-bund-2023--stand-2023-06-01.pdf'
const IMAGE = '/images/e2e-bund-2023--stand-2023-06-01_0.jpg'
// An earlier state whose current edition is not in the archive (no Kurzfassung 2022 in the seed).
const ORPHAN = '/pdfs/e2e-bund-2022-kurzfassung--stand-2022-05-01.pdf'
const ORPHAN_IMAGE = '/images/e2e-bund-2022-kurzfassung--stand-2022-05-01_0.jpg'
const DATA_DIR = process.env.DATA_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data')
const COMPARISON = path.join(DATA_DIR, 'comparisons/e2e-bund-2023--stand-2023-06-01.json')

/** A stored comparison as scripts/compare_states.py writes it, between the fixture and the seed report. */
async function writeComparison(currentId?: number) {
  const ids = await pool.query<{ file_url: string; id: number }>(
    `SELECT file_url, id FROM document WHERE file_url = ANY($1)`,
    [[FILE, '/pdfs/vsbericht-bfv-seed-2023.pdf']]
  )
  const id = (url: string) => ids.rows.find((r) => r.file_url === url)!.id
  mkdirSync(path.dirname(COMPARISON), { recursive: true })
  writeFileSync(
    COMPARISON,
    JSON.stringify({
      earlier_id: id(FILE),
      current_id: currentId ?? id('/pdfs/vsbericht-bfv-seed-2023.pdf'),
      passage_words_removed: 400,
      passage_words_added: 14,
      small_edits: 7,
      blocks: [
        {
          first_pages: [1, 1],
          second_pages: [1, 1],
          removed: { words: 400, text: 'Kapitel über eine später gestrichene Gruppe' },
          added: { words: 0, text: '' },
        },
        {
          first_pages: [1, 1],
          second_pages: [1, 1],
          removed: { words: 0, text: '' },
          added: { words: 14, text: 'Ergänzte Fußnote zum Beschluss des Gerichts über die Nennung der Gruppe im Bericht.' },
        },
      ],
    })
  )
}

async function removeFixtures() {
  await pool.query(`DELETE FROM document_page WHERE document_id IN (SELECT id FROM document WHERE file_url = ANY($1))`, [[FILE, ORPHAN]])
  await pool.query(`DELETE FROM document WHERE file_url = ANY($1)`, [[FILE, ORPHAN]])
}

const SOURCES = [
  { kind: 'urteil', title: 'Urteil zur Nennung im Bericht', date: '2023-09-14', docket: '1 A 23.23', url: 'https://example.org/urteil' },
  { kind: 'presse', title: 'Bericht über das Urteil', url: 'https://example.org/presse' },
]

async function addRevision(year: number, documentType: string, file: string, image: string, day: string, note: string, sources: object[] = []) {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO document (year, title, jurisdiction, file_url, num_pages, document_type, language, revision_date, revision_note, source_url, sources)
     VALUES ($1, $2, 'Bund', $3, 1, $4, 'de', $5, $6, 'https://example.org/vsb-2023.pdf', $7)
     RETURNING id`,
    [year, `Verfassungsschutzbericht ${year}`, file, documentType, day, note, JSON.stringify(sources)]
  )
  copyFileSync(path.join(DATA_DIR, 'images/vsbericht-bfv-seed-2023_0.jpg'), path.join(DATA_DIR, image))
  await pool.query(
    `INSERT INTO document_page (document_id, page_number, content, file_url)
     SELECT $1, 1, content, $2 FROM document_page
     WHERE document_id = (SELECT id FROM document WHERE file_url = '/pdfs/vsbericht-bfv-seed-2023.pdf') AND page_number = 1`,
    [rows[0].id, image]
  )
}

test.describe('earlier states of a report', () => {
  test.beforeAll(async () => {
    await removeFixtures()
    await addRevision(2023, 'jahresbericht', FILE, IMAGE, '2023-06-01', 'Vorabfassung mit einem später entfernten Kapitel.', SOURCES)
    await addRevision(2022, 'kurzfassung', ORPHAN, ORPHAN_IMAGE, '2022-05-01', 'Vorabfassung.')
    await writeComparison()
  })

  test.afterAll(async () => {
    await removeFixtures()
    await pool.end()
    rmSync(path.join(DATA_DIR, IMAGE), { force: true })
    rmSync(path.join(DATA_DIR, ORPHAN_IMAGE), { force: true })
    rmSync(COMPARISON, { force: true })
  })

  test('an earlier state without a current edition in the archive says so and links nowhere', async ({ page }) => {
    await page.goto('/bund/2022/kurzfassung/stand/2022-05-01')
    const note = page.getByRole('note', { name: 'Veraltete Fassung vom 01.05.2022' })
    await expect(note).toContainText('Die aktuelle Fassung liegt im Archiv noch nicht vor.')
    await expect(page.getByRole('link', { name: 'Zur aktuellen Fassung' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Aktuelle Fassung' })).toHaveCount(0)
  })

  test('the current report lists its versions and marks which one is current', async ({ page }) => {
    await page.goto('/bund/2023')
    const versions = page.getByRole('region', { name: 'Versionen dieses Berichts' })
    await expect(versions.getByRole('link', { name: 'Aktuelle Fassung' })).toHaveAttribute('aria-current', 'page')
    await expect(versions.getByText('Veraltet')).toBeVisible()
    await expect(versions.getByText('Vorabfassung mit einem später entfernten Kapitel.')).toBeVisible()
    await expect(page.getByRole('note', { name: /Veraltete Fassung/ })).toHaveCount(0)
  })

  test('an earlier state says it is outdated and links to the current one', async ({ page }) => {
    await page.goto('/bund/2023')
    await page.getByRole('link', { name: 'Fassung vom 01.06.2023' }).click()
    await expect(page).toHaveURL('/bund/2023/stand/2023-06-01')
    const note = page.getByRole('note', { name: 'Veraltete Fassung vom 01.06.2023' })
    await expect(note).toContainText('Vorabfassung mit einem später entfernten Kapitel.')
    await expect(note.getByRole('link', { name: 'Quelle dieser Fassung' })).toHaveAttribute('href', 'https://example.org/vsb-2023.pdf')
    await expect(note.getByRole('listitem')).toHaveText([
      'Urteil: Urteil zur Nennung im Bericht, 14.09.2023, Az. 1 A 23.23',
      'Presse: Bericht über das Urteil',
    ])
    await expect(note.getByRole('link', { name: 'Urteil zur Nennung im Bericht' })).toHaveAttribute('href', 'https://example.org/urteil')
    await expect(page.getByRole('link', { name: 'Als Text' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Fassung vom 01.06.2023' })).toHaveAttribute('aria-current', 'page')
    await note.getByRole('link', { name: 'Zur aktuellen Fassung' }).click()
    await expect(page).toHaveURL('/bund/2023')
  })

  test('an earlier state lists the passages that differ from the current one', async ({ page }) => {
    await page.goto('/bund/2023/stand/2023-06-01')
    const changes = page.getByRole('region', { name: 'Änderungen gegenüber der aktuellen Fassung' })
    await expect(changes).toContainText('2 Passagen geändert: 400 Wörter nur in dieser Fassung, 14 Wörter nur in der aktuellen.')
    await expect(changes).toContainText('Kapitel über eine später gestrichene Gruppe … (400 Wörter insgesamt)')
    await expect(changes.getByText('Nur in der aktuellen Fassung')).toBeVisible()
    await expect(changes.getByRole('link', { name: 'Seite 1 der aktuellen Fassung' }).first()).toHaveAttribute('href', '/bund/2023#1')
    await expect(changes.getByRole('link', { name: 'Seite 1 dieser Fassung' }).first()).toHaveAttribute('href', '#1')
  })

  test('a comparison made against another current document is not shown', async ({ page }) => {
    await writeComparison(-1)
    await page.goto('/bund/2023/stand/2023-06-01')
    const changes = page.getByRole('region', { name: 'Änderungen gegenüber der aktuellen Fassung' })
    await expect(changes).toHaveText(/Der Textvergleich mit der aktuellen Fassung liegt noch nicht vor\./)
    await writeComparison()
  })

  test('unknown or invalid days are not found', async ({ page }) => {
    expect((await page.goto('/bund/2023/stand/2023-06-02'))?.status()).toBe(404)
    expect((await page.goto('/bund/2023/stand/2023-13-01'))?.status()).toBe(404)
  })

  test('the JSON API lists earlier states of the current report', async ({ request }) => {
    const body = await (await request.get('/api/bund/2023')).json()
    expect(body.revisions).toEqual([
      expect.objectContaining({ date: '2023-06-01', source_url: 'https://example.org/vsb-2023.pdf', num_pages: 1, sources: SOURCES }),
    ])
  })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`an earlier state has no WCAG A/AA violations in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.goto('/bund/2023/stand/2023-06-01')
      await expect(page.getByRole('note', { name: /Veraltete Fassung/ })).toBeVisible()
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
    })
  }
})
