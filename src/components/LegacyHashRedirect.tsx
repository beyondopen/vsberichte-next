'use client'

import { useEffect } from 'react'
import { jurisdictions } from '@/lib/jurisdictions'

/** Sections of the former single-page homepage, linked from outside as /#anchor. */
const TARGETS: Record<string, string> = {
  ueber: '/seite/ueber-uns',
  partner: '/seite/ueber-uns',
  danke: '/seite/ueber-uns',
  faq: '/seite/faq',
  suche: '/seite/faq',
  relative: '/seite/faq',
  daten: '/seite/faq',
  kontakt: '/seite/kontakt',
  scannen: '/seite/kontakt',
  mitmachen: '/seite/kontakt',
}

export function legacyHashTarget(hash: string): string | null {
  const anchor = decodeURIComponent(hash.replace(/^#/, '')).toLowerCase()
  if (TARGETS[anchor]) return TARGETS[anchor]
  if (jurisdictions.some((j) => j.toLowerCase() === anchor)) return `/berichte#${anchor}`
  return null
}

export default function LegacyHashRedirect() {
  useEffect(() => {
    const target = legacyHashTarget(window.location.hash)
    if (target) window.location.replace(target)
  }, [])
  return null
}
