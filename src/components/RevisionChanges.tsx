import type { Comparison, ComparedText } from '@/lib/comparison'

function pages([first, last]: [number, number]): string {
  return first === last ? `Seite ${first}` : `Seiten ${first}–${last}`
}

function words(n: number): string {
  return `${n.toLocaleString('de-DE')} ${n === 1 ? 'Wort' : 'Wörter'}`
}

function Passage({ label, text, className }: { label: string; text: ComparedText; className: string }) {
  const cut = text.words > text.text.split(' ').length
  return (
    <div className={`rounded-md border-l-4 px-4 py-3 ${className}`}>
      <p className="text-xs font-semibold uppercase tracking-wider">{label}</p>
      <p className="mt-1 leading-relaxed">
        {text.text}
        {cut && <> … ({words(text.words)} insgesamt)</>}
      </p>
    </div>
  )
}

/** What an earlier state has that the current document lacks, and the reverse. */
export default function RevisionChanges({ comparison, currentPath }: { comparison: Comparison | null; currentPath: string }) {
  return (
    <section aria-labelledby="changes-heading" className="mb-8 max-w-3xl">
      <h2 id="changes-heading" className="font-headline font-bold text-2xl tracking-tight mb-2">
        Änderungen gegenüber der aktuellen Fassung
      </h2>
      {!comparison ? (
        <p className="text-gray-600 dark:text-gray-400">Der Textvergleich mit der aktuellen Fassung liegt noch nicht vor.</p>
      ) : (
        <>
          <p className="text-gray-600 dark:text-gray-400 leading-relaxed mb-4">
            {comparison.blocks.length === 0
              ? 'Keine Passagen ab 12 Wörtern entfernt oder ergänzt.'
              : `${comparison.blocks.length} ${comparison.blocks.length === 1 ? 'Passage' : 'Passagen'} geändert: ${words(comparison.passage_words_removed)} nur in dieser Fassung, ${words(comparison.passage_words_added)} nur in der aktuellen.`}{' '}
            Dazu kommen {comparison.small_edits.toLocaleString('de-DE')} kleinere Abweichungen von weniger als 12 Wörtern,
            meist Unterschiede der Texterkennung; sie sind nicht einzeln aufgeführt. Der Vergleich ist maschinell;
            maßgeblich sind die Seiten selbst.
          </p>
          <ol className="space-y-6">
            {comparison.blocks.map((block, i) => (
              <li key={i} className="space-y-2">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  <a href={`#${block.first_pages[0]}`} className="underline underline-offset-2 text-blue-700 dark:text-blue-400">
                    {pages(block.first_pages)} dieser Fassung
                  </a>
                  {' · '}
                  <a href={`${currentPath}#${block.second_pages[0]}`} className="underline underline-offset-2 text-blue-700 dark:text-blue-400">
                    {pages(block.second_pages)} der aktuellen Fassung
                  </a>
                </p>
                {block.removed.words > 0 && (
                  <Passage
                    label="Nur in dieser Fassung"
                    text={block.removed}
                    className="border-rose-600 bg-rose-50 text-rose-950 dark:bg-rose-950/40 dark:text-rose-50"
                  />
                )}
                {block.added.words > 0 && (
                  <Passage
                    label="Nur in der aktuellen Fassung"
                    text={block.added}
                    className="border-emerald-600 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-50"
                  />
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}
