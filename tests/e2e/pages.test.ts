import { test, expect } from '@playwright/test'
import { execSync } from 'node:child_process'

test.describe('CMS pages from content/pages', () => {
  test.beforeAll(() => {
    execSync('npx tsx scripts/seed-content.ts', { stdio: 'pipe', timeout: 120_000 })
  })

  test('FAQ explains the search operators', async ({ page }) => {
    await page.goto('/seite/faq')
    await expect(page.getByRole('heading', { name: 'Welche Suchoperationen werden unterstützt?' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'links or rechts', exact: true })).toHaveAttribute('href', '/suche?q=links%20or%20rechts')
  })

  test('about page shows the four quotes with their portraits', async ({ page }) => {
    await page.goto('/seite/ueber-uns')
    await expect(page.locator('article blockquote')).toHaveCount(4)
    for (const name of ['Katharina Nocun', 'Linus Neumann', 'Arne Semsrott', 'Michèle Winkler']) {
      await expect(page.getByRole('img', { name })).toBeVisible()
    }
  })

  test('contact page links the PGP key that is served', async ({ page, request }) => {
    await page.goto('/seite/kontakt')
    await expect(page.getByText('918c f3ae ab72 3636 372b 9a22 e761 aa4b d9be 25e0')).toBeVisible()
    const key = await request.get('/static/vsberichte_2024.asc')
    expect(await key.text()).toContain('BEGIN PGP PUBLIC KEY BLOCK')
  })

  test('imprint lists the current board, register and contact information', async ({ page }) => {
    await page.goto('/seite/impressum')
    await expect(page.getByText('Open Knowledge Foundation Deutschland e.V.')).toBeVisible()
    const article = page.locator('article')
    for (const text of ['VR 30468 B', 'DE278022128', 'Elina Eickstädt', 'Fiona Krakenbürger']) {
      await expect(article).toContainText(text)
    }
    await expect(article.getByRole('link', { name: /Telefon/ })).toHaveAttribute('href', 'tel:+493097894230')
  })

  test('footer and signup point to the local archive policy', async ({ page, request }) => {
    await page.goto('/')
    for (const area of ['footer', '#newsletter form']) {
      await expect(page.locator(area).getByRole('link', { name: /Datenschutz/ })).toHaveAttribute('href', '/seite/datenschutz')
    }
    const res = await request.get('/seite/datenschutz', { maxRedirects: 0 })
    expect(res.status()).toBe(200)
    await page.locator('footer').getByRole('link', { name: 'Datenschutz' }).click()
    await expect(page).toHaveURL('/seite/datenschutz')
    for (const text of ['Suchbegriffe', '183 Tage', 'listen.daten.cool', 'dark-mode', 'Art. 21 DSGVO']) {
      await expect(page.locator('article')).toContainText(text)
    }
    await expect(page.getByRole('link', { name: 'datenschutz@okfn.de' }).first()).toHaveAttribute('href', 'mailto:datenschutz@okfn.de')
  })
})

test.describe('Links from the former site', () => {
  for (const [hash, path] of [['#faq', '/seite/faq'], ['#kontakt', '/seite/kontakt'], ['#ueber', '/seite/ueber-uns']]) {
    test(`/${hash} opens ${path}`, async ({ page }) => {
      await page.goto(`/${hash}`)
      await expect(page).toHaveURL(new RegExp(`${path}$`))
    })
  }

  test('/#bayern opens the Bayern block of the report list', async ({ page }) => {
    await page.goto('/#bayern')
    await expect(page).toHaveURL(/\/berichte#bayern$/)
    await expect(page.locator('#bayern')).toBeInViewport()
  })

  test('blog images keep working', async ({ request }) => {
    const res = await request.get('/blog/images/regional.png')
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toBe('image/png')
  })

  test('a report page anchor scrolls to that page', async ({ page }) => {
    await page.goto('/bayern/2023#2')
    await expect(page.locator('[id="2"]')).toBeInViewport()
  })

  test('search results link to the matching page', async ({ page }) => {
    await page.goto('/suche?q=NSU')
    const href = await page.getByRole('link', { name: /^Verfassungsschutzbericht / }).first().getAttribute('href')
    expect(href).toMatch(/^\/[A-Za-z0-9%-]+\/\d{4}(\/[a-z-]+)?#\d+$/)
  })

  test('the FAQ example /suche?jurisdiction=bund filters to the Bund reports', async ({ page }) => {
    await page.goto('/suche?jurisdiction=bund&q=Verfassungsschutz')
    const badges = page.locator('main article span.bg-blue-100')
    await expect(badges.first()).toBeVisible()
    for (const text of await badges.allInnerTexts()) expect(text).toBe('Bund')
  })
})
