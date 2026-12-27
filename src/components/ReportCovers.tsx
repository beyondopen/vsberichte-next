'use client'

import Image, { getImageProps } from 'next/image'
import Link from 'next/link'
import { Pause, Play, Shuffle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { jurisdictionToSlug } from '@/lib/jurisdictions'
import type { CoverImage } from '@/lib/queries/documents'

const imageProps = { width: 320, height: 452, sizes: '(min-width: 500px) 210px, 43vw' }
const controlClass = 'inline-flex items-center gap-1.5 px-2 py-2 hover:text-yellow-300 focus-visible:outline-2 focus-visible:outline-yellow-300'

export default function ReportCovers({ covers }: { covers: CoverImage[] }) {
  const [{ pair, slot }, setDisplay] = useState(() => ({ pair: covers.slice(0, 2), slot: 0 }))
  const [paused, setPaused] = useState(false)
  const [requested, setRequested] = useState(false)
  const links = useRef<HTMLDivElement>(null)
  const remaining = useRef(covers.slice(2))

  useEffect(() => {
    if (covers.length <= 2 || !links.current) return
    const gallery = links.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let pending: HTMLImageElement | null = null

    function canPlay() {
      const bounds = gallery.getBoundingClientRect()
      return !paused && !reduced.matches && !document.hidden &&
        bounds.bottom > 0 && bounds.top < window.innerHeight &&
        !gallery.matches(':hover, :focus-within')
    }

    function advance(manual: boolean) {
      if (pending || (!manual && !canPlay())) return
      if (!remaining.current.length) {
        remaining.current = covers.filter(c => !pair.some(p => p.file_url === c.file_url))
      }
      const [next] = remaining.current.splice(Math.floor(Math.random() * remaining.current.length), 1)
      // Keep the link and its old cover together until the next image is available.
      const { props } = getImageProps({ ...imageProps, src: next.file_url, alt: '' })
      const image = new window.Image()
      pending = image
      image.onload = () => {
        pending = null
        setRequested(false)
        if (manual ? gallery.matches(':hover, :focus-within') : !canPlay()) {
          remaining.current.push(next)
          return
        }
        setDisplay({ pair: pair.map((cover, i) => i === slot ? next : cover), slot: 1 - slot })
      }
      image.onerror = () => {
        pending = null
        setRequested(false)
      }
      image.sizes = imageProps.sizes
      image.srcset = props.srcSet ?? ''
      image.src = props.src
    }

    if (requested) advance(true)
    const timer = window.setInterval(() => advance(false), 8000)
    return () => {
      window.clearInterval(timer)
      if (pending) pending.onload = pending.onerror = null
    }
  }, [covers, requested, pair, paused, slot])

  return (
    <div className="mx-auto w-full max-w-md">
      <div ref={links} className="grid grid-cols-2 items-start gap-5 sm:gap-7">
        {pair.map((cover, i) => (
          <Link
            key={cover.file_url}
            href={`/${jurisdictionToSlug(cover.jurisdiction)}/${cover.year}`}
            prefetch={false}
            className="group min-w-0 text-center text-sm text-gray-200 hover:text-yellow-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-yellow-300 motion-safe:animate-in motion-safe:fade-in-25 motion-safe:duration-500"
          >
            <Image
              {...imageProps}
              src={cover.file_url}
              alt=""
              loading="eager"
              className={`mb-4 aspect-[1/1.414] w-full bg-white object-contain shadow-xl motion-safe:transition-transform group-hover:rotate-0 group-focus-visible:rotate-0 ${i === 0 ? '-rotate-3' : 'rotate-3'}`}
            />
            <span className="block min-h-10 underline decoration-gray-500 underline-offset-4 wrap-anywhere">
              {cover.jurisdiction} {cover.year}
            </span>
          </Link>
        ))}
      </div>
      {covers.length > 2 && (
        <div className="mt-2 flex justify-center gap-2 text-sm text-gray-300 [@media(scripting:none)]:hidden">
          <button type="button" className={`${controlClass} motion-reduce:hidden`} onClick={() => setPaused(!paused)}>
            {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
            {paused ? 'Abspielen' : 'Pause'}
          </button>
          <button type="button" className={controlClass} aria-busy={requested} onClick={() => setRequested(true)}>
            <Shuffle size={14} aria-hidden="true" /> Nächstes Cover
          </button>
        </div>
      )}
    </div>
  )
}
