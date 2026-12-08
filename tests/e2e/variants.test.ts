import { test, expect } from '@playwright/test'

// Seed: Bund 2023 exists as Jahresbericht, as Kurzfassung and in English.
test.describe('Report variants', () => {
  test('the main report links to its other editions', async ({ page }) => {
    await page.goto('/bund/2023')
    const editions = page.getByRole('navigation', { name: 'Fassungen' })
    await expect(editions.getByRole('link')).toHaveText(['Jahresbericht', 'Englisch', 'Kurzfassung'])
    await expect(editions.getByRole('link', { name: 'Jahresbericht' })).toHaveAttribute('aria-current', 'page')
    await editions.getByRole('link', { name: 'Englisch' }).click()
    await expect(page).toHaveURL(/\/bund\/2023\/en$/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Englisch')
    await expect(page.getByRole('link', { name: 'PDF herunterladen' })).toHaveAttribute(
      'href',
      '/pdfs/vsbericht-bfv-seed-2023_en.pdf'
    )
  })

  test('a variant offers its own text export and JSON', async ({ page, request }) => {
    await page.goto('/bund/2023/kurzfassung')
    await expect(page.getByRole('link', { name: 'Als Text' })).toHaveAttribute('href', '/text-export/bund-2023-kurzfassung')
    await expect(page.getByRole('link', { name: 'JSON-API' })).toHaveAttribute('href', '/api/bund/2023/kurzfassung')

    const text = await request.get('/text-export/bund-2023-kurzfassung')
    expect(await text.text()).toContain('Kurzfassung')
    const json = await (await request.get('/api/bund/2023/en')).json()
    expect(json).toMatchObject({ document_type: 'jahresbericht', language: 'en', year: 2023 })
    expect((await (await request.get('/api/bund/2023')).json()).language).toBe('de')
  })

  test('unknown variants and editions are 404', async ({ request }) => {
    for (const path of ['/bund/2023/fr', '/bund/2023/unsinn', '/bund/2022/kurzfassung', '/api/bund/2023/fr', '/text-export/bund-2023-xx']) {
      expect((await request.get(path)).status(), path).toBe(404)
    }
  })

  test('search results link to the matching edition', async ({ page }) => {
    await page.goto('/suche?q=Annual')
    const result = page.locator('article').first()
    await expect(result.getByText('Englisch', { exact: true })).toBeVisible()
    await expect(result.getByRole('link', { name: /Verfassungsschutzbericht Bund 2023/ })).toHaveAttribute(
      'href',
      /^\/bund\/2023\/en#\d+$/
    )
  })
})
