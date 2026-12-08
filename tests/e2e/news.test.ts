import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'

test.describe('News', () => {
  test.beforeAll(() => {
    execSync('npx tsx scripts/seed-content.ts', { stdio: 'pipe', timeout: 120_000 })
  })

  test('lists the four migrated articles', async ({ page }) => {
    await page.goto('/news')
    for (const title of ['Pressemitteilung: Launch Verfassungsschutzberichte.de', 'Unser Talk auf dem 36C3', 'Urteil im Anhang', 'Neue Berichte, neues Feature']) {
      await expect(page.getByRole('link', { name: title }).first()).toBeVisible()
    }
  })

  test('an article keeps its table and headings', async ({ page }) => {
    await page.goto('/news/ein-urteil-im-anhang')
    const article = page.locator('article')
    await expect(article.getByRole('heading', { level: 2 }).first()).toBeVisible()
    await expect(article.locator('table tr')).toHaveCount(18)
    await expect(article.getByRole('cell', { name: 'Thüringen' })).toBeVisible()
  })

  test('an article shows its uploaded image', async ({ page }) => {
    await page.goto('/news/neue-berichte-neues-feature')
    const image = page.locator('article').getByRole('img', { name: 'Regionale Verteilung VVN-BDA' })
    await expect(image).toBeVisible()
    expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  })
})
