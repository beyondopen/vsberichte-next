import { test, expect } from '@playwright/test'

// URLs of the previous site that must keep working
const redirects: [string, string][] = [
  ['/trends', '/analyse'],
  ['/regional', '/analyse'],
  ['/impressum', '/seite/impressum'],
  ['/blog', '/news'],
  ['/blog/launch', '/news/launch-verfassungsschutzberichte-de-ist-online'],
  ['/blog/36c3', '/news/verfassungsschutzberichte-auf-dem-36c3'],
  ['/blog/urteil-im-anhang', '/news/ein-urteil-im-anhang'],
  ['/blog/neue-berichte-neues-feature', '/news/neue-berichte-neues-feature'],
]

for (const [from, to] of redirects) {
  test(`${from} redirects permanently to ${to}`, async ({ request }) => {
    const res = await request.get(from, { maxRedirects: 0 })
    expect(res.status()).toBe(308)
    expect(new URL(res.headers()['location'], 'http://x').pathname).toBe(to)
  })
}

test('/blog/ with trailing slash ends on /news', async ({ request }) => {
  const res = await request.get('/blog/')
  expect(new URL(res.url()).pathname).toBe('/news')
})
