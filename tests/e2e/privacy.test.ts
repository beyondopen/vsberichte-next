import { expect, test, type Page, type Request } from '@playwright/test'

const offered = process.env.ANALYTICS_ENABLED === 'true'
const optIn = 'Statistik für diesen Besuch erlauben'

async function intercept(page: Page) {
  const requests: Request[] = []
  await page.route('https://matomo.daten.cool/**', route => {
    requests.push(route.request())
    return route.fulfill({ status: 204 })
  })
  return requests
}

for (const javaScriptEnabled of [true, false]) {
  test.describe(`privacy with JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, () => {
    test.use({ javaScriptEnabled })
    test('searches and the notice work without tracking', async ({ page }) => {
      const requests = await intercept(page)
      await page.goto('/suche?q=NSU')
      await expect(page.getByText('Ergebnisse').first()).toBeVisible()
      await page.locator('footer').getByRole('link', { name: 'Datenschutz' }).click()
      await expect(page.getByRole('heading', { name: 'Newsletter', exact: true })).toBeVisible()
      if (offered && javaScriptEnabled) {
        await expect(page.getByRole('button', { name: optIn })).toBeVisible()
      } else {
        await expect(page.getByRole('button', { name: optIn })).toHaveCount(0)
      }
      expect(requests).toHaveLength(0)
    })
  })
}

if (offered) {
  test('opt-in counts only sections without search terms and stops on withdrawal', async ({ page }) => {
    const requests = await intercept(page)
    await page.goto('/seite/datenschutz')
    await page.getByRole('button', { name: optIn }).click()
    const nav = page.getByRole('navigation')
    await nav.getByRole('link', { name: /Startseite/ }).click()
    await page.getByRole('link', { name: 'NSU', exact: true }).click()
    await expect(page).toHaveURL('/suche?q=NSU')
    await expect.poll(() => requests.length).toBe(2)
    for (const [i, req] of requests.entries()) {
      expect(req.url()).toBe('https://matomo.daten.cool/matomo.php')
      expect(req.method()).toBe('POST')
      const headers = await req.allHeaders()
      expect(headers.referer).toBeUndefined()
      expect(headers.cookie).toBeUndefined()
      expect(Object.fromEntries(new URLSearchParams(req.postData()!))).toEqual({
        idsite: '3', rec: '1', url: 'https://verfassungsschutzberichte.de/' + (i ? 'suche' : ''),
      })
    }
    await page.locator('footer').getByRole('link', { name: 'Datenschutz' }).click()
    await page.getByRole('button', { name: 'Einwilligung widerrufen' }).click()
    await nav.getByRole('link', { name: 'Berichte', exact: true }).click()
    await expect(page).toHaveURL('/berichte')
    await page.locator('footer').getByRole('link', { name: 'Datenschutz' }).click()
    await expect(page.getByRole('button', { name: optIn })).toBeVisible()
    expect(requests).toHaveLength(2)
  })

  test('Do Not Track suppresses the offer', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { value: '1' }))
    const requests = await intercept(page)
    await page.goto('/seite/datenschutz')
    await page.getByRole('button', { name: 'Dunkelmodus umschalten' }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await expect(page.getByRole('button', { name: optIn })).toHaveCount(0)
    expect(requests).toHaveLength(0)
  })
}
