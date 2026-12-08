import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import { PRIVACY_URL } from './src/lib/site'

const onionHost = 'zq5xve7vxljrsccptc4wxmuebnuiglhylahfwahyw7dzlxc43em4w6yd.onion'

const nextConfig: NextConfig = {
  output: 'standalone',
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubdomains; preload' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin' },
        {
          key: 'Content-Security-Policy',
          value: [
            "default-src 'self'",
            // React's development build needs eval for its debugging features.
            `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''} https://matomo.daten.cool`,
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: https://matomo.daten.cool",
            "font-src 'self'",
            "connect-src 'self' https://matomo.daten.cool",
            "form-action 'self' https://listen.daten.cool",
            "frame-ancestors 'self'",
          ].join('; '),
        },
        { key: 'Onion-Location', value: `http://${onionHost}/:path*` },
      ],
    }]
  },
  async rewrites() {
    return [
      { source: '/:slug.txt', destination: '/text-export/:slug' },
    ]
  },
  async redirects() {
    // /trends and /regional were merged into /analyse; query strings
    // (q, term, remove, min_year, max_year) pass through unchanged and
    // remain valid on the new page.
    return [
      { source: '/trends', destination: '/analyse', permanent: true },
      { source: '/regional', destination: '/analyse', permanent: true },
      { source: '/impressum', destination: '/seite/impressum', permanent: true },
      // Blog posts became news articles with longer slugs.
      { source: '/blog', destination: '/news', permanent: true },
      { source: '/blog/launch', destination: '/news/launch-verfassungsschutzberichte-de-ist-online', permanent: true },
      { source: '/blog/36c3', destination: '/news/verfassungsschutzberichte-auf-dem-36c3', permanent: true },
      { source: '/blog/urteil-im-anhang', destination: '/news/ein-urteil-im-anhang', permanent: true },
      { source: '/blog/neue-berichte-neues-feature', destination: '/news/neue-berichte-neues-feature', permanent: true },
      // Blog images were uploaded to the media collection under the same file names.
      { source: '/blog/images/:file', destination: '/cms/media/file/:file', permanent: true },
      // The operator's privacy policy covers the site.
      { source: '/seite/datenschutz', destination: PRIVACY_URL, permanent: false },
    ]
  },
}

// Payload asks every page for the color-scheme client hint with Critical-CH, which makes
// Chromium load each first visit twice. Only the admin's theme reads that hint.
const config = withPayload(nextConfig)
const payloadHeaders = config.headers!
config.headers = async () =>
  (await payloadHeaders()).map((rule) =>
    rule.headers.some((h) => h.key === 'Critical-CH') ? { ...rule, source: '/admin/:path*' } : rule
  )

export default config
