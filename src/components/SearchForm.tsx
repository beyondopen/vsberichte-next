'use client'

import { useCallback, useRef } from 'react'
import { Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useAutocomplete } from '@/components/search/useAutocomplete'
import AutocompleteList from '@/components/search/AutocompleteList'

/**
 * Homepage search: native input that navigates to /suche on submit,
 * with the shared autocomplete dropdown (useAutocomplete). Picking a
 * suggestion navigates immediately. Without JavaScript the plain GET form
 * submits to /suche as before.
 */
export default function SearchForm() {
  const router = useRouter()

  const submitSearch = useCallback(
    (q: string) => {
      if (q.trim()) {
        router.push(`/suche?q=${encodeURIComponent(q.trim())}`)
      }
    },
    [router]
  )

  const wrapperRef = useRef<HTMLDivElement>(null)
  const ac = useAutocomplete({ onSelect: submitSearch, wrapperRef })

  return (
    <div ref={wrapperRef} className="relative">
      <form
        action="/suche"
        method="get"
        role="search"
        className="flex items-center rounded-lg p-1.5 bg-white shadow-lg"
        onSubmit={(e) => {
          e.preventDefault()
          ac.close()
          submitSearch(String(new FormData(e.currentTarget).get('q') ?? ''))
        }}
      >
        <label htmlFor="search-input" className="sr-only">
          Suchbegriff
        </label>
        <div className="relative flex-1 min-w-0">
          <input
            id="search-input"
            name="q"
            type="search"
            placeholder="Suchbegriff"
            {...ac.inputProps}
            className="w-full bg-white px-3 py-2.5 rounded text-base sm:text-lg text-gray-950 placeholder-gray-600 focus:outline-2 focus:outline-blue-700"
          />
          <AutocompleteList
            suggestions={ac.suggestions}
            open={ac.open}
            activeIndex={ac.activeIndex}
            listId={ac.listId}
            optionId={ac.optionId}
            onPick={ac.pick}
            onHover={ac.setActiveIndex}
          />
        </div>
        <button
          type="submit"
          className="flex items-center gap-2 rounded-md bg-yellow-400 px-4 sm:px-6 py-3 text-gray-950 font-semibold hover:bg-yellow-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <Search size={18} aria-hidden="true" className="hidden sm:block" />
          Suchen
        </button>
      </form>
    </div>
  )
}
