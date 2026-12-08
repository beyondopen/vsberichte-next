import { test, expect, type Page } from '@playwright/test'

/**
 * Open the jurisdiction combobox and toggle one option. The button#
 * selector only matches the hydrated combobox, not the pre-mount native
 * <select> fallback that shares the id.
 */
async function toggleJurisdiction(page: Page, name: string) {
  await page.locator('button#filter-jurisdiction').click()
  await page.getByRole('option', { name, exact: true }).click()
  await page.keyboard.press('Escape')
}

test.describe('Search', () => {
  test('shows search form', async ({ page }) => {
    await page.goto('/suche')
    await expect(page.locator('h1')).toContainText('Suche')
    await expect(page.locator('form[action="/suche"]')).toBeVisible()
  })

  test('returns results for NSU', async ({ page }) => {
    await page.goto('/suche?q=NSU')
    await expect(page.locator('text=Ergebnisse')).toBeVisible()
    // Should have result cards
    await expect(page.locator('article').first()).toBeVisible()
  })

  test('highlights search terms in snippets', async ({ page }) => {
    await page.goto('/suche?q=NSU')
    const mark = page.locator('mark').first()
    await expect(mark).toBeVisible()
    await expect(mark).toContainText('NSU')
  })

  test('has working filters', async ({ page }) => {
    await page.goto('/suche')
    // Jurisdiction combobox (replaces the native select after hydration)
    await expect(page.locator('#filter-jurisdiction')).toBeVisible()
    await expect(page.locator('input[name="min_year"]')).toBeVisible()
    await expect(page.locator('input[name="max_year"]')).toBeVisible()
    // Dual-thumb year slider mounts after hydration
    await expect(page.getByRole('slider')).toHaveCount(2)
  })

  test('jurisdiction combobox applies instantly without submit', async ({ page }) => {
    await page.goto('/suche?q=NSU')
    await expect(page.locator('article').first()).toBeVisible()
    await toggleJurisdiction(page, 'Bund')
    await expect(page).toHaveURL(/jurisdiction=Bund/)
    await expect(page).toHaveURL(/q=NSU/)
    await expect(page.locator('#filter-jurisdiction')).toContainText('Bund')
  })

  test('jurisdiction combobox supports multiple selections', async ({ page }) => {
    await page.goto('/suche?q=Verfassungsschutz')
    await page.locator('button#filter-jurisdiction').click()
    await page.getByRole('option', { name: 'Bund', exact: true }).click()
    await page.getByRole('option', { name: 'Bayern', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/jurisdiction=Bund&jurisdiction=Bayern/)
    await expect(page.locator('#filter-jurisdiction')).toContainText('Bund, Bayern')
  })

  test('deselecting in the combobox removes the param again', async ({ page }) => {
    await page.goto('/suche?q=NSU&jurisdiction=Bund')
    await toggleJurisdiction(page, 'Bund')
    await expect(page).not.toHaveURL(/jurisdiction=/)
    await expect(page.locator('#filter-jurisdiction')).toContainText('Alle Behörden')
  })

  test('typing applies the search after a pause', async ({ page }) => {
    await page.goto('/suche')
    await page.locator('#search-input').fill('NSU')
    await expect(page).toHaveURL(/q=NSU/)
    await expect(page.locator('text=Ergebnisse')).toBeVisible()
  })

  test('text typed before hydration is applied once the page is interactive', async ({ page }) => {
    let release!: () => void
    const scriptsHeld = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/_next/static/**/*.js', async (route) => {
      await scriptsHeld
      await route.continue()
    })
    await page.goto('/suche', { waitUntil: 'domcontentloaded' })
    await page.locator('#search-input').fill('NSU')
    release()
    await expect(page.locator('form[data-enhanced]')).toBeAttached()
    await expect(page).toHaveURL(/q=NSU/)
  })

  test('year slider commit updates the URL', async ({ page }) => {
    await page.goto('/suche?q=NSU')
    const maxThumb = page.getByRole('slider').last()
    await maxThumb.focus()
    await page.keyboard.press('ArrowLeft')
    await expect(page).toHaveURL(/max_year=\d{4}/)
  })

  test('submit button is hidden once instant apply is active', async ({ page }) => {
    await page.goto('/suche')
    await expect(page.locator('form[data-enhanced]')).toBeAttached()
    await expect(page.locator('[data-filter-submit]')).toBeHidden()
  })

  test('filter change resets pagination', async ({ page }) => {
    await page.goto('/suche?q=Verfassungsschutz&seite=2')
    await toggleJurisdiction(page, 'Bund')
    await expect(page).toHaveURL(/jurisdiction=Bund/)
    expect(page.url()).not.toContain('seite=')
  })

  test('search input shows autocomplete suggestions', async ({ page }) => {
    await page.goto('/suche')
    await page.locator('#search-input').pressSequentially('nsu')
    const listbox = page.getByRole('listbox')
    await expect(listbox).toBeVisible()
    await expect(listbox.getByRole('option').first()).toContainText(/nsu/i)
  })

  test('picking a suggestion via keyboard applies it instantly', async ({ page }) => {
    await page.goto('/suche')
    const input = page.locator('#search-input')
    await input.pressSequentially('nsu')
    await expect(page.getByRole('listbox')).toBeVisible()
    await input.press('ArrowDown')
    await input.press('Enter')
    await expect(page).toHaveURL(/q=nsu/)
    await expect(page.getByRole('listbox')).not.toBeVisible()
  })

  test('clicking a suggestion applies it instantly', async ({ page }) => {
    await page.goto('/suche')
    const input = page.locator('#search-input')
    await input.pressSequentially('nsu')
    const listbox = page.getByRole('listbox')
    await expect(listbox).toBeVisible()
    await listbox.getByRole('option', { name: 'nsu', exact: true }).click()
    await expect(page).toHaveURL(/q=nsu(&|$)/)
    await expect(input).toHaveValue('nsu')
  })

  test('Escape closes the suggestion dropdown', async ({ page }) => {
    await page.goto('/suche')
    const input = page.locator('#search-input')
    await input.pressSequentially('nsu')
    await expect(page.getByRole('listbox')).toBeVisible()
    await input.press('Escape')
    await expect(page.getByRole('listbox')).not.toBeVisible()
  })

  test('a single result page shows no pagination', async ({ page }) => {
    // The seed corpus has fewer hits than one result page (20)
    await page.goto('/suche?q=Verfassungsschutz')
    await expect(page.getByText(/\d+ Ergebnisse? für/)).toBeVisible()
    await expect(page.getByText(/Seite \d+ von \d+/)).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Seitennavigation' })).toHaveCount(0)
  })

  test('clicking result image opens expanded lightbox', async ({ page }) => {
    await page.goto('/suche?q=NSU')
    // Click the first search result thumbnail
    const thumbnail = page.locator('article button[aria-label*="vergrößern"]').first()
    await expect(thumbnail).toBeVisible()
    await thumbnail.click()

    // Lightbox should appear (scoped by label — the Next.js dev error
    // overlay is also a role=dialog and would trip strict mode)
    const lightbox = page.getByRole('dialog', { name: /Seite/ })
    await expect(lightbox).toBeVisible()

    // Lightbox should contain the full image
    const expandedImg = lightbox.locator('img')
    await expect(expandedImg).toBeVisible()

    // Close via the close button
    await lightbox.locator('button[aria-label="Schließen"]').click()
    await expect(lightbox).not.toBeVisible()
  })

  test('lightbox closes on Escape key', async ({ page }) => {
    await page.goto('/suche?q=NSU')
    const thumbnail = page.locator('article button[aria-label*="vergrößern"]').first()
    await thumbnail.click()

    const lightbox = page.getByRole('dialog', { name: /Seite/ })
    await expect(lightbox).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(lightbox).not.toBeVisible()
  })

  test('shows no results for nonsense query', async ({ page }) => {
    await page.goto('/suche?q=xyzzy12345nonexistent')
    // Should show 0 results or "keine Ergebnisse"
    await expect(page.locator('text=0 Ergebnis').or(page.locator('text=Keine'))).toBeVisible()
  })
})
