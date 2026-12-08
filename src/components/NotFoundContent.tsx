import Link from 'next/link'

export function NotFoundContent() {
  return (
    <section className="max-w-3xl mx-auto px-6 py-24 text-center">
      <p className="text-sm font-medium text-blue-700 dark:text-blue-400">404</p>
      <h1 className="mt-2 text-3xl font-bold">Seite nicht gefunden</h1>
      <p className="mt-4 text-gray-600 dark:text-gray-300">
        Diese Adresse gibt es nicht. Vielleicht hilft die Übersicht aller Berichte oder die Suche weiter.
      </p>
      <div className="mt-8 flex justify-center gap-4">
        <Link href="/berichte" className="px-4 py-2 rounded-lg bg-blue-700 text-white hover:bg-blue-800">
          Alle Berichte
        </Link>
        <Link href="/suche" className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-900">
          Suche
        </Link>
      </div>
    </section>
  )
}
