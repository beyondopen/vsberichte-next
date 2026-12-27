import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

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

  test('shows two linked title pages with visible captions and no redundant alt text', async ({ page }) => {
    await page.goto('/')
    const hero = page.locator('main section').first()
    const covers = hero.locator('img')
    await expect(covers.first()).toBeAttached()
    await expect(covers).toHaveCount(2)
    for (const cover of await covers.all()) {
      await expect(cover).toHaveCSS('object-fit', 'contain')
      await expect(cover).toHaveCSS('opacity', '1')
      const link = cover.locator('..')
      const [jurisdiction, year] = (await link.innerText()).trim().split(' ')
      await expect(link).toHaveAttribute('href', `/${encodeURIComponent(jurisdiction.toLowerCase())}/${year}`)
    }
    for (const alt of await covers.evaluateAll((imgs) => imgs.map((i) => i.getAttribute('alt')))) {
      expect(alt).toBe('')
    }
    await expect(hero.getByRole('img')).toHaveCount(0)
  })

  test('covers alternate, pause on interaction and keep a manual control', async ({ page }) => {
    await page.clock.install()
    await page.goto('/')
    await expect(page.getByRole('img', { name: /^Liniendiagramm:/ })).toHaveCount(4)
    const links = page.locator('main section').first().locator('a:has(img)')
    const initial = await links.allTextContents()
    await page.clock.fastForward(8100)
    await expect(links.first()).not.toHaveText(initial[0])
    await expect(links.last()).toHaveText(initial[1])
    const second = await links.allTextContents()
    await links.last().focus()
    await page.clock.fastForward(8100)
    await expect(links).toHaveText(second)
    await page.getByRole('button', { name: 'Pause' }).click()
    await page.clock.fastForward(8100)
    await expect(links).toHaveText(second)
    await page.getByRole('button', { name: 'Nächstes Cover' }).click()
    await expect(links.last()).not.toHaveText(second[1])
    await expect(links.first()).toHaveText(second[0])
    expect(new Set([...initial, ...await links.allTextContents()]).size).toBe(4)
    await page.getByRole('button', { name: 'Abspielen' }).click()
    await page.clock.fastForward(8100)
    await expect(links.first()).not.toHaveText(second[0])
  })

  test('a slow replacement cannot change the link under the pointer', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Pause' }).click()
    const first = page.locator('main section').first().locator('a:has(img)').first()
    const original = await first.getAttribute('href')
    const next = page.getByRole('button', { name: 'Nächstes Cover' })
    await page.route('**/_next/image?*', async route => {
      await first.hover()
      await route.continue()
    }, { times: 1 })
    await next.click()
    await expect.poll(() => first.evaluate(link => link.matches(':hover'))).toBe(true)
    await expect(next).toHaveAttribute('aria-busy', 'false')
    await expect(first).toHaveAttribute('href', original!)
  })

  test('reduced motion keeps the pair still until a manual change', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.install()
    await page.goto('/')
    await expect(page.getByRole('img', { name: /^Liniendiagramm:/ })).toHaveCount(4)
    const links = page.locator('main section').first().locator('a:has(img)')
    const initial = await links.allTextContents()
    await expect(page.getByRole('button', { name: 'Pause' })).toBeHidden()
    await page.clock.fastForward(8100)
    await expect(links).toHaveText(initial)
    await page.getByRole('button', { name: 'Nächstes Cover' }).click()
    await expect(links.first()).not.toHaveText(initial[0])
    await expect(links.first()).toHaveCSS('animation-name', 'none')
    await expect(links.last()).toHaveText(initial[1])
  })

  for (const width of [320, 768]) {
    test(`navigation and search fit the first screen at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 568 })
      await page.goto('/')
      await page.evaluate(() => document.fonts.ready)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await expect(page.getByRole('button', { name: 'Suchen' })).toBeInViewport({ ratio: 1 })
      if (width === 320) {
        const menu = page.getByRole('button', { name: 'Menü öffnen' })
        await expect(menu).toBeInViewport({ ratio: 1 })
        await menu.click()
        await expect(page.getByRole('navigation').getByRole('link', { name: 'Publikationen' })).toBeVisible()
      }
    })
  }

  test('long suggestions fit and tabbing out exposes the example links', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.route('**/api/auto-complete?*', route =>
      route.fulfill({ json: ['verfassungsschutzberichte', 'verfassungsschutz'] }))
    await page.goto('/')
    const input = page.getByRole('combobox', { name: 'Suchbegriff' })
    await input.fill('ve')
    const option = page.getByRole('option').first()
    await expect(option).toBeVisible()
    expect.soft(await option.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await input.press('Tab')
    await expect(page.getByRole('listbox')).toBeHidden()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'NSU', exact: true })).toBeFocused()
  })

  test('the search keeps typing that precedes hydration', async ({ page }) => {
    let release!: () => void
    const scriptsHeld = new Promise<void>(resolve => { release = resolve })
    await page.route('**/_next/static/**/*.js', async route => {
      await scriptsHeld
      await route.continue()
    })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const input = page.getByRole('combobox', { name: 'Suchbegriff' })
    await input.fill('nsu')
    release()
    await expect(page.getByRole('option', { name: 'nsu', exact: true })).toBeVisible()
    await input.press('Enter')
    await expect(page).toHaveURL('/suche?q=nsu')
  })

  test('the latest year opens the filtered grid and the federal link opens the viewer', async ({ page }) => {
    await page.goto('/')
    const archive = page.getByRole('region', { name: 'Berichte nach Behörde und Jahr' })
    await archive.getByText('Jahrgang 2023 öffnen').click()
    await expect(page).toHaveURL('/berichte?min_year=2023&max_year=2023')
    await expect(page.locator('a[href="/bund/2023"]')).toBeVisible()
    await expect(page.locator('a[href="/bund/2022"]')).toHaveCount(0)
    await page.goBack()
    await archive.getByText('Bundesbericht 2023 lesen').click()
    await expect(page).toHaveURL('/bund/2023')
    await expect(page.getByText('Seite 1', { exact: true })).toBeVisible()
  })

  test('earlier editions are opt-in from the context section', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: /Frühere Fassungen/ }).click()
    await expect(page.getByLabel('Frühere Fassungen einbeziehen')).toBeChecked()
    await expect(page.getByLabel('Publikationen einbeziehen')).not.toBeChecked()
  })

  test('the comparison uses the chart data and opens the same terms and years', async ({ page }) => {
    await page.route('**/stats?*', async route => {
      const params = new URL(route.request().url()).searchParams
      const term = params.get('q')
      if (term !== 'Facebook' && term !== 'Telegram') return route.continue()
      expect(params.get('min_year')).toBe('2015')
      const values = term === 'Facebook' ? { 2020: 0.00015, 2021: 0.00012 } : { 2020: 0, 2021: 0.00021 }
      await route.fulfill({ json: [term, values] })
    })
    await page.goto('/')
    const table = page.getByRole('table', { name: /Facebook oder Telegram/ })
    await expect(table.getByRole('columnheader')).toHaveText(['Begriff', '2020', '2021'])
    await expect(table.getByRole('cell')).toHaveText(['15', '12', '0', '21'])
    await page.getByRole('link', { name: /Tabelle und Ländervergleich.*Facebook/ }).click()
    await expect(page).toHaveURL(url => url.pathname === '/analyse')
    const params = new URL(page.url()).searchParams
    expect(params.getAll('q')).toEqual(['Facebook', 'Telegram'])
    expect(params.get('min_year')).toBe('2015')
    expect(params.get('max_year')).toBe(String(new Date().getFullYear() - 1))
  })

  test('one failed series leaves the other charts and analysis link available', async ({ page }) => {
    await page.route('**/stats?q=Telegram&*', route => route.fulfill({ status: 503 }))
    await page.goto('/')
    await expect(page.getByText('Diagramm konnte nicht geladen werden.')).toHaveCount(1)
    await expect(page.getByRole('img', { name: /^Liniendiagramm:/ })).toHaveCount(3)
    await expect(page.getByRole('link', { name: /Tabelle und Ländervergleich.*Facebook/ })).toBeVisible()
  })

  test('shows all four attributed excerpts and the portrait credit', async ({ page }) => {
    const source = readFileSync('content/pages/ueber-uns.md', 'utf8')
    const statements = source.split('\n> „').slice(1)
    expect(statements).toHaveLength(4)
    await page.goto('/#stimmen')
    const section = page.getByRole('region', { name: 'Stimmen zum Archiv' })
    const figures = section.getByRole('figure')
    await expect(figures).toHaveCount(statements.length)
    for (const [i, statement] of statements.entries()) {
      const figure = figures.nth(i)
      const excerpt = (await figure.locator('blockquote').innerText()).slice(1, -1)
      expect(excerpt.length).toBeGreaterThan(0)
      expect(statement.split('“\n')[0]).toContain(excerpt)
      const name = statement.match(/— \[(.+?)\]/)![1]
      await expect(figure.getByText(name, { exact: true })).toBeVisible()
      const photo = figure.locator('img')
      await photo.scrollIntoViewIfNeeded()
      await expect.poll(() => photo.evaluate(img => img instanceof HTMLImageElement ? img.naturalWidth : 0)).toBeGreaterThan(0)
    }
    await expect(section.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/')
    await expect(section.getByRole('link', { name: /in voller Länge/ })).toHaveAttribute('href', '/seite/ueber-uns')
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
