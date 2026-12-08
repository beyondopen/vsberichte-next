import { test, expect } from '@playwright/test'

test.describe('Homepage', () => {
  test('renders with German content', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('h1')).toContainText('Verfassungsschutz')
  })

  test('has navigation links', async ({ page }) => {
    await page.goto('/')
    const nav = page.locator('nav')
    await expect(nav.getByRole('link', { name: 'Berichte', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Suche', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Analyse', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'News', exact: true })).toBeVisible()
  })

  test('shows corpus figures and the coverage matrix', async ({ page }) => {
    await page.goto('/')
    const stats = page.locator('dl')
    await expect(stats.getByText('Jahresberichte')).toBeVisible()
    const reports = await stats.locator('dt:has-text("Jahresberichte") + dd').textContent()
    expect(Number(reports?.replace(/\./g, ''))).toBeGreaterThan(0)
    const bund = page.getByRole('link', { name: /^Bund: \d+ Berichte/ })
    await expect(bund).toHaveAttribute('href', '/berichte#bund')
  })

  test('shows no emoji', async ({ page }) => {
    await page.goto('/')
    const text = await page.locator('main').innerText()
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u)
  })

  test('has working search form', async ({ page }) => {
    await page.goto('/')
    const searchInput = page.locator('input[name="q"]').first()
    await searchInput.fill('NSU')
    await searchInput.press('Enter')
    await expect(page).toHaveURL(/\/suche\?q=NSU/)
  })

  test('has skip-to-content link', async ({ page }) => {
    await page.goto('/')
    const skipLink = page.locator('a[href="#main-content"]')
    await expect(skipLink).toBeAttached()
  })

  test('has dark mode toggle', async ({ page }) => {
    await page.goto('/')
    const toggle = page.getByLabel(/Dunkelmodus/i)
    await expect(toggle).toBeVisible()
  })
})
